import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Not, Repository } from 'typeorm';
import { Role, StatutMembre } from '../common/enums';
import { Membre } from '../membre/entities/membre.entity';
import {
  ActionAdmin,
  TypeActionAdmin,
} from '../admin/entities/action-admin.entity';
import { Pays } from './entities/pays.entity';
import { MoyenPaiement } from './entities/moyen-paiement.entity';
import {
  ModifierMoyenPaiementDto,
  ModifierPaysDto,
} from './dto/modifier-pays.dto';

/**
 * Pays utilisé quand un client ne précise pas de pays (anciennes versions du
 * mobile, qui ne connaissaient que le Bénin). Rétro-compatibilité uniquement.
 */
export const CODE_PAYS_PAR_DEFAUT = 'BJ';

/** Pays vu par le site admin. */
export type PaysAdmin = Pays & { nombreMembres: number };

/**
 * Accès aux pays et à leurs moyens de paiement. Point unique pour connaître le
 * fuseau, l'indicatif ou la devise d'un membre.
 */
@Injectable()
export class PaysService {
  constructor(
    @InjectRepository(Pays)
    private readonly paysRepo: Repository<Pays>,
    @InjectRepository(MoyenPaiement)
    private readonly moyenRepo: Repository<MoyenPaiement>,
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
  ) {}

  /**
   * Pays proposés à l'inscription et à la connexion, avec leurs moyens actifs :
   * les pays ouverts, puis les pays fermés qui ont encore des comptes. Sans ces
   * derniers, leurs membres ne pourraient plus choisir leur pays pour se
   * connecter. L'inscription y reste refusée par `trouverActif`.
   */
  async listerPublics(): Promise<Pays[]> {
    const pays = await this.paysRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.moyensPaiement', 'mp')
      .where(
        `(p.actif OR EXISTS (SELECT 1 FROM membres m WHERE m.code_pays = p.code AND m.statut <> :cloture))`,
        { cloture: StatutMembre.CLOTURE },
      )
      .orderBy('p.actif', 'DESC')
      .addOrderBy('p.nom', 'ASC')
      .getMany();
    return pays.map((p) => ({
      ...p,
      moyensPaiement: (p.moyensPaiement ?? [])
        .filter((m) => m.actif)
        .sort((a, b) => a.ordre - b.ordre),
    }));
  }

  /** Tous les pays pour le site admin : moyens triés et nombre de membres (hors comptes clôturés). */
  async listerPourAdmin(): Promise<PaysAdmin[]> {
    const [tous, comptes] = await Promise.all([
      this.listerTous(),
      this.membreRepo
        .createQueryBuilder('m')
        .select('m.codePays', 'code')
        .addSelect('COUNT(*)', 'nombre')
        .where('m.role = :role AND m.statut <> :cloture', {
          role: Role.MEMBRE,
          cloture: StatutMembre.CLOTURE,
        })
        .groupBy('m.codePays')
        .getRawMany<{ code: string; nombre: string }>(),
    ]);
    const nombres = new Map(comptes.map((c) => [c.code, Number(c.nombre)]));
    return tous.map((p) => ({
      ...p,
      moyensPaiement: [...(p.moyensPaiement ?? [])].sort(
        (a, b) => a.ordre - b.ordre,
      ),
      nombreMembres: nombres.get(p.code) ?? 0,
    }));
  }

  /** Tous les pays (actifs ou non), avec tous leurs moyens. Pour l'admin et la tâche de clôture. */
  listerTous(): Promise<Pays[]> {
    return this.paysRepo.find({
      relations: { moyensPaiement: true },
      order: { nom: 'ASC' },
    });
  }

  /** Pays par son code. Lève 404 s'il n'existe pas. */
  async trouver(code: string): Promise<Pays> {
    const pays = await this.paysRepo.findOneBy({ code: code.toUpperCase() });
    if (!pays) {
      throw new NotFoundException(`Pays introuvable : « ${code} ».`);
    }
    return pays;
  }

  /** Pays ouvert aux inscriptions. Lève 400 s'il est inconnu ou fermé. */
  async trouverActif(code: string): Promise<Pays> {
    const pays = await this.paysRepo.findOneBy({
      code: code.toUpperCase(),
      actif: true,
    });
    if (!pays) {
      throw new BadRequestException(
        "Ce pays n'est pas encore disponible dans l'application.",
      );
    }
    return pays;
  }

  /** Pays d'un membre. */
  async duMembre(membreId: number): Promise<Pays> {
    const membre = await this.membreRepo.findOne({
      where: { id: membreId },
      relations: { pays: true },
    });
    if (!membre?.pays) {
      throw new NotFoundException('Membre introuvable.');
    }
    return membre.pays;
  }

  /** Fuseau horaire du pays d'un membre (ex. « Africa/Porto-Novo »). */
  async fuseauDuMembre(membreId: number): Promise<string> {
    return (await this.duMembre(membreId)).fuseau;
  }

  /**
   * Moyen de paiement choisi pour un retrait. Il doit appartenir au pays du
   * membre, être actif et permettre le retrait.
   */
  async moyenDeRetrait(
    codePays: string,
    moyenPaiementId: number,
  ): Promise<MoyenPaiement> {
    const moyen = await this.moyenRepo.findOneBy({
      id: moyenPaiementId,
      codePays,
      actif: true,
      retrait: true,
    });
    if (!moyen) {
      throw new BadRequestException(
        "Ce moyen de paiement n'est pas disponible pour un retrait dans votre pays.",
      );
    }
    return moyen;
  }

  /**
   * Moyen de paiement choisi pour un dépôt. Il doit appartenir au pays du
   * membre, être actif et permettre la collecte.
   */
  async moyenDeCollecte(
    codePays: string,
    moyenPaiementId: number,
  ): Promise<MoyenPaiement> {
    const moyen = await this.moyenRepo.findOneBy({
      id: moyenPaiementId,
      codePays,
      actif: true,
      collecte: true,
    });
    if (!moyen) {
      throw new BadRequestException(
        "Ce moyen de paiement n'est pas disponible pour un dépôt dans votre pays.",
      );
    }
    return moyen;
  }

  // ─────────────────────────────────────────────
  //  Administration (journalisée dans actions_admin)
  // ─────────────────────────────────────────────

  /**
   * Ouvre ou ferme un pays aux inscriptions. Ses membres actuels continuent de
   * se connecter, déposer et retirer (décision du 31/12/2026). Un pays ne peut
   * être ouvert que s'il a au moins un moyen de paiement actif qui permet le
   * retrait : sinon ses membres pourraient déposer sans jamais pouvoir retirer.
   */
  modifierPays(
    adminId: number,
    code: string,
    dto: ModifierPaysDto,
  ): Promise<Pays> {
    return this.paysRepo.manager.transaction(async (manager) => {
      const pays = await this.verrouiller(manager, code);
      if (dto.actif === undefined || dto.actif === pays.actif) return pays;
      if (dto.actif && (await this.compterRetraits(manager, pays.code)) === 0) {
        throw new BadRequestException(
          "Impossible d'ouvrir ce pays : il n'a aucun moyen de paiement actif qui permet le retrait.",
        );
      }
      const avant = { actif: pays.actif };
      pays.actif = dto.actif;
      const enregistre = await manager.getRepository(Pays).save(pays);
      await this.journaliser(manager.getRepository(ActionAdmin), adminId, {
        entite: 'pays',
        entiteId: pays.code,
        details: { nom: pays.nom, avant, apres: { actif: enregistre.actif } },
      });
      return enregistre;
    });
  }

  /**
   * Modifie un moyen de paiement (actif, collecte, retrait). Refusé si cela
   * laisse sans aucun moyen de retrait un pays ouvert, ou fermé mais qui a
   * encore des membres : leur argent serait bloqué.
   */
  async modifierMoyenPaiement(
    adminId: number,
    id: number,
    dto: ModifierMoyenPaiementDto,
  ): Promise<MoyenPaiement> {
    const introuvable = () =>
      new NotFoundException(`Moyen de paiement introuvable : ${id}.`);
    const lu = await this.moyenRepo.findOneBy({ id });
    if (!lu) throw introuvable();

    return this.moyenRepo.manager.transaction(async (manager) => {
      const pays = await this.verrouiller(manager, lu.codePays);
      // Relu sous le verrou : un autre admin a pu le changer entre-temps.
      const moyen = await manager
        .getRepository(MoyenPaiement)
        .findOneBy({ id });
      if (!moyen) throw introuvable();
      const etat = (m: MoyenPaiement) => ({
        actif: m.actif,
        collecte: m.collecte,
        retrait: m.retrait,
      });
      const avant = etat(moyen);
      moyen.actif = dto.actif ?? moyen.actif;
      moyen.collecte = dto.collecte ?? moyen.collecte;
      moyen.retrait = dto.retrait ?? moyen.retrait;
      const apres = etat(moyen);
      if (
        avant.actif === apres.actif &&
        avant.collecte === apres.collecte &&
        avant.retrait === apres.retrait
      ) {
        return moyen;
      }

      const perdRetrait =
        avant.actif && avant.retrait && !(apres.actif && apres.retrait);
      if (
        perdRetrait &&
        (await this.compterRetraits(manager, pays.code)) <= 1 &&
        (pays.actif || (await this.aDesComptes(manager, pays.code)))
      ) {
        throw new BadRequestException(
          `Impossible : c'est le dernier moyen de retrait (${pays.nom}). Les membres ne pourraient plus retirer leur argent.`,
        );
      }

      const enregistre = await manager.getRepository(MoyenPaiement).save(moyen);
      await this.journaliser(manager.getRepository(ActionAdmin), adminId, {
        entite: 'moyen_paiement',
        entiteId: String(moyen.id),
        details: { nom: `${moyen.libelle} (${pays.nom})`, avant, apres },
      });
      return enregistre;
    });
  }

  /**
   * Verrou du pays : un seul changement à la fois sur un pays et ses moyens.
   * Sinon deux admins pourraient couper chacun un des deux derniers moyens.
   */
  private async verrouiller(
    manager: EntityManager,
    code: string,
  ): Promise<Pays> {
    const pays = await manager.getRepository(Pays).findOne({
      where: { code: code.toUpperCase() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!pays) throw new NotFoundException(`Pays introuvable : « ${code} ».`);
    return pays;
  }

  private compterRetraits(
    manager: EntityManager,
    codePays: string,
  ): Promise<number> {
    return manager
      .getRepository(MoyenPaiement)
      .count({ where: { codePays, actif: true, retrait: true } });
  }

  private aDesComptes(
    manager: EntityManager,
    codePays: string,
  ): Promise<boolean> {
    return manager
      .getRepository(Membre)
      .existsBy({ codePays, statut: Not(StatutMembre.CLOTURE) });
  }

  private async journaliser(
    repo: Repository<ActionAdmin>,
    adminId: number,
    cible: {
      entite: string;
      entiteId: string;
      details: Record<string, unknown>;
    },
  ): Promise<void> {
    await repo.save(
      repo.create({
        admin: { id: adminId },
        membreCible: null,
        action: TypeActionAdmin.MODIFIER_PAYS,
        entite: cible.entite,
        entiteId: cible.entiteId,
        details: cible.details,
      }),
    );
  }
}
