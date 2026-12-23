import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { Membre } from '../membre/entities/membre.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { JetonRafraichissementService } from '../jeton-rafraichissement/jeton-rafraichissement.service';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { Role, StatutMembre } from '../common/enums';
import {
  JwtPayload,
  JwtRetraitPayload,
} from './interfaces/jwt-payload.interface';
import { InscriptionDto } from './dto/inscription.dto';
import { VerifierNumeroDto } from './dto/verifier-numero.dto';
import { ConnexionDto } from './dto/connexion.dto';
import { ChangerPasswordDto } from './dto/changer-password.dto';
import { DefinirCodeRetraitDto } from './dto/definir-code-retrait.dto';
import {
  estPhoneValide,
  normaliserPhone,
} from '../common/utils/telephone.util';
import { refuserCodeTropSimple } from '../common/utils/code-retrait.util';
import { CODE_PAYS_PAR_DEFAUT, PaysService } from '../pays/pays.service';
import { DocumentsLegauxService } from '../documents-legaux/documents-legaux.service';
import { VersionsAccepteesDto } from '../documents-legaux/dto/versions-acceptees.dto';
import { TypeDocumentLegal } from '../documents-legaux/types-document';
import { EtatKyc, lireEtatKyc } from '../kyc/etat-kyc.util';

/** Hash bcrypt factice utilisé pour égaliser le temps de réponse quand le phone est inconnu. */
const HASH_FACTICE = '$2b$12$invalidhashfacticeXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/** Réglages d'une session particulière (ex. site administrateur). */
export interface OptionsSession {
  /** Seul ce rôle peut ouvrir ou prolonger la session. */
  roleExige?: Role;
  /** Durée du jeton de rafraîchissement (défaut : `jwt.refreshExpiresInDays`). */
  dureeMs?: number;
}

export interface ConnexionResult extends TokenPair {
  membre: Membre;
}

/**
 * Réponse de `GET /auth/moi` : le membre, les textes légaux à (re)accepter, et
 * s'il a un code de retrait (faux pour un ancien membre, ou après une
 * réinitialisation par un administrateur).
 */
export type ProfilMembre = Membre & {
  documentsAAccepter: TypeDocumentLegal[];
  codeRetraitDefini: boolean;
  /** État du KYC : l'application rappelle de le faire tant qu'il n'est pas envoyé. */
  kyc: EtatKyc;
};

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
    @InjectRepository(Portefeuille)
    private readonly portefeuilleRepo: Repository<Portefeuille>,
    private readonly jetonService: JetonRafraichissementService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly parametres: ParametreSystemeService,
    private readonly paysService: PaysService,
    private readonly documentsLegaux: DocumentsLegauxService,
  ) {}

  // ─────────────────────────────────────────────
  //  Inscription
  // ─────────────────────────────────────────────

  /**
   * Inscrit un nouveau membre avec rôle 'membre' (jamais configurable par le client).
   * Crée son portefeuille, son code de retrait et enregistre l'acceptation des
   * textes légaux dans la même transaction, puis émet les deux jetons.
   */
  async inscrire(dto: InscriptionDto): Promise<ConnexionResult> {
    // Les textes acceptés doivent être ceux en vigueur (400 sinon).
    this.documentsLegaux.verifierVersions(dto);
    refuserCodeTropSimple(dto.codeRetrait);
    const { phone, pays } = await this.numeroLibre(dto);
    const rounds = this.config.get<number>('bcrypt.rounds') ?? 12;

    const [hashedPassword, hashedCode] = await Promise.all([
      bcrypt.hash(dto.password, rounds),
      bcrypt.hash(dto.codeRetrait, rounds),
    ]);

    const membre = await this.membreRepo.manager.transaction(
      async (manager) => {
        const mRepo = manager.getRepository(Membre);
        const pRepo = manager.getRepository(Portefeuille);

        const nouveau = mRepo.create({
          nom: dto.nom,
          phone,
          codePays: pays.code,
          password: hashedPassword,
          codeRetrait: hashedCode,
          role: Role.MEMBRE, // forcé côté serveur
          statut: StatutMembre.ACTIF, // forcé côté serveur
        });
        const saved = await mRepo.save(nouveau);

        const portefeuille = pRepo.create({
          soldeCotisation: 0,
          soldeEpargne: 0,
          soldeBloque: 0,
          membre: saved,
        });
        await pRepo.save(portefeuille);

        await this.documentsLegaux.enregistrerAcceptations(manager, saved.id);

        return saved;
      },
    );

    const tokens = await this.emettrePaire(membre);
    return { membre, ...tokens };
  }

  /**
   * Contrôle fait dès le formulaire d'inscription, avant le choix du code de
   * retrait. `inscrire` refait le même contrôle : le numéro peut être pris
   * entre-temps.
   */
  async verifierNumero(dto: VerifierNumeroDto): Promise<void> {
    await this.numeroLibre(dto);
  }

  /** Numéro normalisé et son pays. 400 s'il est invalide, 409 s'il est déjà inscrit. */
  private async numeroLibre(dto: VerifierNumeroDto) {
    const pays = await this.paysService.trouverActif(
      dto.codePays ?? CODE_PAYS_PAR_DEFAUT,
    );
    const phone = normaliserPhone(dto.phone, pays);
    if (!estPhoneValide(phone, pays)) {
      throw new BadRequestException(
        `Numéro invalide pour ce pays : ${pays.longueurNumero} chiffres attendus (sans l'indicatif +${pays.indicatif}).`,
      );
    }
    // L'unicité reste garantie par la base ; ce contrôle donne un message clair.
    if (await this.membreRepo.existsBy({ phone })) {
      throw new ConflictException(
        'Un compte existe déjà avec ce numéro. Connectez-vous.',
      );
    }
    return { phone, pays };
  }

  // ─────────────────────────────────────────────
  //  Profil
  // ─────────────────────────────────────────────

  /**
   * Membre connecté avec son pays et les moyens de paiement actifs de ce pays
   * (triés par ordre). Renvoie une instance de `Membre` : les champs
   * `@Exclude` restent masqués par le sérialiseur.
   */
  async profil(membreId: number): Promise<ProfilMembre> {
    // Lectures indépendantes, lancées en même temps.
    const [membre, documentsAAccepter, codeRetraitDefini, kyc] =
      await Promise.all([
        this.membreRepo.findOne({
          where: { id: membreId },
          relations: { pays: { moyensPaiement: true } },
        }),
        this.documentsLegaux.documentsAAccepter(membreId),
        this.membreRepo.existsBy({ id: membreId, codeRetrait: Not(IsNull()) }),
        lireEtatKyc(this.membreRepo.manager, membreId),
      ]);
    if (!membre) {
      throw new NotFoundException('Membre introuvable.');
    }
    if (membre.pays?.moyensPaiement) {
      membre.pays.moyensPaiement = membre.pays.moyensPaiement
        .filter((m) => m.actif)
        .sort((a, b) => a.ordre - b.ordre);
    }
    return Object.assign(membre, {
      documentsAAccepter,
      codeRetraitDefini,
      kyc,
    });
  }

  /**
   * Acceptation des textes légaux par un membre déjà inscrit (nouvelle
   * version des CGU ou de la politique de confidentialité).
   */
  accepterDocuments(
    membreId: number,
    dto: VersionsAccepteesDto,
  ): Promise<void> {
    return this.documentsLegaux.accepter(membreId, dto);
  }

  // ─────────────────────────────────────────────
  //  Connexion
  // ─────────────────────────────────────────────

  /**
   * Vérifie phone + password avec protection anti-énumération et anti-bruteforce.
   * Message d'erreur UNIQUE et générique quelle que soit la raison de l'échec
   * (phone inconnu vs mauvais password).
   */
  async seConnecter(
    dto: ConnexionDto,
    options: OptionsSession = {},
  ): Promise<ConnexionResult> {
    // Pays fermé aux inscriptions : ses membres existants doivent pouvoir se
    // connecter, d'où `trouver` (et non `trouverActif`).
    const pays = await this.paysService.trouver(
      dto.codePays ?? CODE_PAYS_PAR_DEFAUT,
    );
    const phone = normaliserPhone(dto.phone, pays);

    // Charge le membre avec les colonnes select:false nécessaires à la vérification.
    const membre = await this.membreRepo
      .createQueryBuilder('m')
      .addSelect('m.password')
      .addSelect('m.tentativesConnexionEchouees')
      .addSelect('m.connexionBloqueeJusqua')
      .where('m.phone = :phone', { phone })
      .getOne();

    // ---- Protection anti-bruteforce ----
    if (membre) this.verifierBlocageConnexion(membre);

    // ---- Anti-énumération : compare toujours un hash, même si le membre est absent ----
    const hashAComparer = membre?.password ?? HASH_FACTICE;
    const passwordOk = await bcrypt.compare(dto.password, hashAComparer);

    if (!membre || !passwordOk) {
      // Incrémente le compteur uniquement si le membre existe
      if (membre) {
        await this.incrementerTentativesConnexion(membre);
      }
      throw new UnauthorizedException('Identifiants invalides.');
    }

    // ---- Vérification du statut (APRÈS le check password pour ne pas révéler l'existence) ----
    if (membre.statut === StatutMembre.SUSPENDU) {
      throw new UnauthorizedException(
        "Compte suspendu. Contactez l'administration.",
      );
    }
    if (membre.statut === StatutMembre.CLOTURE) {
      throw new UnauthorizedException('Compte clôturé.');
    }

    if (options.roleExige && membre.role !== options.roleExige) {
      throw new ForbiddenException(
        "Accès réservé à l'administration : ce compte n'est pas autorisé.",
      );
    }

    // Connexion réussie : réinitialise le compteur
    await this.membreRepo.update(membre.id, {
      tentativesConnexionEchouees: 0,
      connexionBloqueeJusqua: null,
    });

    const tokens = await this.emettrePaire(membre, options.dureeMs);
    return { membre, ...tokens };
  }

  // ─────────────────────────────────────────────
  //  Rafraîchissement avec rotation
  // ─────────────────────────────────────────────

  /**
   * Rotation du refresh token :
   * - L'ancien est révoqué.
   * - Un nouveau couple est émis.
   * - Si l'ancien était déjà révoqué → détection de vol → révocation totale.
   */
  async rafraichir(
    refreshTokenBrut: string,
    options: OptionsSession = {},
  ): Promise<TokenPair> {
    const jeton = await this.jetonService.trouverActif(refreshTokenBrut);

    if (!jeton) {
      // Peut-être un token révoqué réutilisé → on tente de trouver le membre
      // pour révoquer toute sa famille (best-effort, sans exposer d'info).
      const hash = this.jetonService.hash(refreshTokenBrut);
      const jetonRevoqu = await this.jetonService['repo']?.findOne({
        where: { hashJeton: hash },
        relations: { membre: true },
      });
      if (jetonRevoqu?.membre) {
        await this.jetonService.revoquerTousPourMembre(jetonRevoqu.membre.id);
      }
      throw new UnauthorizedException(
        'Jeton de rafraîchissement invalide ou expiré.',
      );
    }

    // Vérification d'expiration (double-check)
    if (jeton.expireLe < new Date()) {
      await this.jetonService.revoquer(refreshTokenBrut);
      throw new UnauthorizedException('Jeton de rafraîchissement expiré.');
    }

    const membre = jeton.membre;
    if (membre.statut !== StatutMembre.ACTIF) {
      await this.jetonService.revoquer(refreshTokenBrut);
      throw new UnauthorizedException('Compte inactif.');
    }

    if (options.roleExige && membre.role !== options.roleExige) {
      throw new UnauthorizedException("Accès réservé à l'administration.");
    }

    // Rotation : révoque l'ancien, émet un nouveau
    await this.jetonService.revoquer(refreshTokenBrut);
    return this.emettrePaire(membre, options.dureeMs);
  }

  // ─────────────────────────────────────────────
  //  Déconnexion
  // ─────────────────────────────────────────────

  async seDeconnecter(refreshTokenBrut: string): Promise<void> {
    await this.jetonService.revoquer(refreshTokenBrut);
  }

  // ─────────────────────────────────────────────
  //  Changer le mot de passe
  // ─────────────────────────────────────────────

  /**
   * Change le mot de passe et ferme toutes les sessions. Renvoie un nouveau
   * couple de jetons : l'appareil utilisé reste connecté, les autres non.
   */
  async changerPassword(
    membreId: number,
    dto: ChangerPasswordDto,
  ): Promise<TokenPair> {
    const membre = await this.confirmerPassword(
      membreId,
      dto.ancienPassword,
      'Ancien mot de passe incorrect.',
    );

    // Refuse un nouveau password identique au codeRetrait actuel
    if (membre.codeRetrait) {
      const identique = await bcrypt.compare(
        dto.nouveauPassword,
        membre.codeRetrait,
      );
      if (identique) {
        throw new BadRequestException(
          'Le nouveau mot de passe ne peut pas être identique au code de retrait.',
        );
      }
    }

    const rounds = this.config.get<number>('bcrypt.rounds') ?? 12;
    const hash = await bcrypt.hash(dto.nouveauPassword, rounds);
    await this.membreRepo.update(membreId, { password: hash });
    return this.deconnecterAutresAppareils(membre);
  }

  /**
   * Ferme toutes les sessions du membre et en ouvre une nouvelle pour
   * l'appareil qui fait la demande. Les jetons d'accès déjà émis restent
   * valables jusqu'à leur expiration (15 min par défaut).
   *
   * Les anciens jetons sont supprimés, pas révoqués : présenter un jeton
   * révoqué passe pour un vol et fermerait aussi la nouvelle session (voir
   * `rafraichir`), dès qu'un des autres appareils se rallumerait.
   */
  async deconnecterAutresAppareils(membre: Membre): Promise<TokenPair> {
    await this.jetonService.supprimerTousPourMembre(membre.id);
    return this.emettrePaire(membre);
  }

  // ─────────────────────────────────────────────
  //  Définir / changer le code de retrait
  // ─────────────────────────────────────────────

  /**
   * Contrôle fait avant le choix du nouveau code de retrait.
   * `definirCodeRetrait` redemande et revérifie le mot de passe.
   */
  async verifierPassword(membreId: number, password: string): Promise<void> {
    await this.confirmerPassword(membreId, password, 'Mot de passe incorrect.');
  }

  async definirCodeRetrait(
    membreId: number,
    dto: DefinirCodeRetraitDto,
  ): Promise<void> {
    refuserCodeTropSimple(dto.codeRetrait);
    const membre = await this.confirmerPassword(
      membreId,
      dto.password,
      'Mot de passe incorrect.',
    );

    if (dto.codeRetrait === dto.password) {
      throw new BadRequestException(
        'Le code de retrait doit être différent du mot de passe.',
      );
    }

    // Vérification supplémentaire : compare le code brut avec le hash du password
    const identique = await bcrypt.compare(dto.codeRetrait, membre.password);
    if (identique) {
      throw new BadRequestException(
        'Le code de retrait doit être différent du mot de passe.',
      );
    }

    const rounds = this.config.get<number>('bcrypt.rounds') ?? 12;
    const hash = await bcrypt.hash(dto.codeRetrait, rounds);
    // Nouveau code : les essais ratés de l'ancien ne comptent plus.
    await this.membreRepo.update(membreId, {
      codeRetrait: hash,
      tentativesCodeRetraitEchouees: 0,
      codeRetraitBloqueJusqua: null,
    });
  }

  // ─────────────────────────────────────────────
  //  Vérification du code de retrait
  // ─────────────────────────────────────────────

  /**
   * Vérifie le code de retrait avec blocage anti-bruteforce.
   * Si correct, retourne un jeton JWT à courte durée de vie (purpose = 'retrait').
   */
  async verifierCodeRetrait(
    membreId: number,
    codeBrut: string,
  ): Promise<string> {
    const membre = await this.membreRepo
      .createQueryBuilder('m')
      .addSelect('m.codeRetrait')
      .addSelect('m.tentativesCodeRetraitEchouees')
      .addSelect('m.codeRetraitBloqueJusqua')
      .where('m.id = :id', { id: membreId })
      .getOne();

    if (!membre) throw new NotFoundException('Membre introuvable.');

    if (!membre.codeRetrait) {
      throw new BadRequestException(
        "Vous n'avez pas encore défini de code de retrait. " +
          'Rendez-vous sur /auth/code-retrait pour en créer un.',
      );
    }

    this.verifierBlocageCodeRetrait(membre);

    const codeOk = await bcrypt.compare(codeBrut, membre.codeRetrait);
    if (!codeOk) {
      await this.incrementerTentativesCodeRetrait(membre);
      // 403 et non 401 : pour l'application, 401 = session expirée. Elle
      // renouvelait le jeton et renvoyait le même code, compté deux fois.
      throw new ForbiddenException('Code de retrait incorrect.');
    }

    // Réinitialise le compteur
    await this.membreRepo.update(membreId, {
      tentativesCodeRetraitEchouees: 0,
      codeRetraitBloqueJusqua: null,
    });

    return this.emettrJetonRetrait(membreId);
  }

  /**
   * Méthode interne réutilisable par les futures routes de retrait.
   * Lève une exception si le code est invalide ou si le membre est bloqué.
   */
  async verifierCodeRetraitInterne(
    membreId: number,
    codeBrut: string,
  ): Promise<void> {
    await this.verifierCodeRetrait(membreId, codeBrut);
  }

  // ─────────────────────────────────────────────
  //  Méthodes privées utilitaires
  // ─────────────────────────────────────────────

  /** Émet un access token + refresh token et persiste le refresh en base. */
  private async emettrePaire(
    membre: Membre,
    dureeMs?: number,
  ): Promise<TokenPair> {
    const payload: JwtPayload = { sub: membre.id, role: membre.role };

    const accessExpires =
      this.config.get<string>('jwt.accessExpiresIn') ?? '15m';
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: accessExpires as never,
      audience: 'tontine-access',
    });

    const refreshDays =
      this.config.get<number>('jwt.refreshExpiresInDays') ?? 30;
    const refreshToken = crypto.randomBytes(48).toString('hex');
    const expireLe = new Date(
      Date.now() + (dureeMs ?? refreshDays * 24 * 60 * 60 * 1000),
    );

    await this.jetonService.creer(membre.id, refreshToken, expireLe);

    return { accessToken, refreshToken };
  }

  /** Émet un jeton de retrait JWT (courte durée, audience dédiée). */
  private emettrJetonRetrait(membreId: number): string {
    const payload: JwtRetraitPayload = { sub: membreId, purpose: 'retrait' };
    const expires = this.config.get<string>('jwt.retraitExpiresIn') ?? '5m';
    return this.jwtService.sign(payload, {
      expiresIn: expires as never,
      audience: 'tontine-retrait',
      // Identifiant unique, exigé et consommé par les retraits (usage unique).
      jwtid: crypto.randomUUID(),
    });
  }

  /**
   * Membre connecté qui confirme son mot de passe avant une action sensible.
   * Partage le compteur d'essais de la connexion : sans lui, un téléphone
   * laissé ouvert permettrait d'essayer des mots de passe sans limite.
   * Renvoie le membre avec `password` et `codeRetrait` (hachés). 403 si faux.
   */
  private async confirmerPassword(
    membreId: number,
    password: string,
    messageErreur: string,
  ): Promise<Membre> {
    const membre = await this.membreRepo
      .createQueryBuilder('m')
      .addSelect('m.password')
      .addSelect('m.codeRetrait')
      .where('m.id = :id', { id: membreId })
      .getOne();
    if (!membre) throw new NotFoundException('Membre introuvable.');

    this.verifierBlocageConnexion(membre);
    if (!(await bcrypt.compare(password, membre.password))) {
      await this.incrementerTentativesConnexion(membre);
      throw new ForbiddenException(messageErreur);
    }
    if (membre.tentativesConnexionEchouees > 0) {
      await this.membreRepo.update(membreId, {
        tentativesConnexionEchouees: 0,
        connexionBloqueeJusqua: null,
      });
    }
    return membre;
  }

  /** Refuse (429) tant que le blocage après trop de mots de passe faux court. */
  private verifierBlocageConnexion(membre: Membre): void {
    if (
      membre.connexionBloqueeJusqua &&
      membre.connexionBloqueeJusqua > new Date()
    ) {
      const restantMs = membre.connexionBloqueeJusqua.getTime() - Date.now();
      const restantMin = Math.ceil(restantMs / 60000);
      throw new HttpException(
        `Trop de tentatives. Réessayez dans ${restantMin} minute(s).`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Incrémente le compteur de tentatives de connexion et bloque si dépassement. */
  private async incrementerTentativesConnexion(membre: Membre): Promise<void> {
    const max = await this.parametres
      .getNumber('max_tentatives_connexion')
      .catch(() => 5);
    const dureeMins = await this.parametres
      .getNumber('duree_blocage_connexion_minutes')
      .catch(() => 15);

    const nouvelles = (membre.tentativesConnexionEchouees ?? 0) + 1;
    const bloqueeJusqua =
      nouvelles >= max ? new Date(Date.now() + dureeMins * 60 * 1000) : null;

    await this.membreRepo.update(membre.id, {
      tentativesConnexionEchouees: nouvelles,
      connexionBloqueeJusqua: bloqueeJusqua,
    });
  }

  /** Vérifie si le membre est bloqué pour le code de retrait. */
  private verifierBlocageCodeRetrait(membre: Membre): void {
    if (
      membre.codeRetraitBloqueJusqua &&
      membre.codeRetraitBloqueJusqua > new Date()
    ) {
      const restantMs = membre.codeRetraitBloqueJusqua.getTime() - Date.now();
      const restantMin = Math.ceil(restantMs / 60000);
      throw new HttpException(
        `Code de retrait bloqué. Réessayez dans ${restantMin} minute(s).`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Incrémente le compteur de tentatives de code de retrait et bloque si dépassement. */
  private async incrementerTentativesCodeRetrait(
    membre: Membre,
  ): Promise<void> {
    const max = await this.parametres
      .getNumber('max_tentatives_code_retrait')
      .catch(() => 3);
    const dureeMins = await this.parametres
      .getNumber('duree_blocage_code_retrait_minutes')
      .catch(() => 30);

    const nouvelles = (membre.tentativesCodeRetraitEchouees ?? 0) + 1;
    const bloqueeJusqua =
      nouvelles >= max ? new Date(Date.now() + dureeMins * 60 * 1000) : null;

    await this.membreRepo.update(membre.id, {
      tentativesCodeRetraitEchouees: nouvelles,
      codeRetraitBloqueJusqua: bloqueeJusqua,
    });
  }
}
