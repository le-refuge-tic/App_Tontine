import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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

  /** Pays ouverts aux inscriptions, avec leurs moyens de paiement actifs. */
  async listerActifs(): Promise<Pays[]> {
    const pays = await this.paysRepo.find({
      where: { actif: true },
      relations: { moyensPaiement: true },
      order: { nom: 'ASC' },
    });
    return pays.map((p) => ({
      ...p,
      moyensPaiement: (p.moyensPaiement ?? [])
        .filter((m) => m.actif)
        .sort((a, b) => a.ordre - b.ordre),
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
   * Active ou désactive un pays. Un pays ne peut être activé que s'il a au
   * moins un moyen de paiement actif qui permet le retrait : sinon ses
   * membres pourraient déposer sans jamais pouvoir retirer.
   */
  async modifierPays(
    adminId: number,
    code: string,
    dto: ModifierPaysDto,
  ): Promise<Pays> {
    const pays = await this.trouver(code);
    if (dto.actif === true) {
      await this.verifierMoyenDeRetrait(pays.code);
    }
    const avant = { actif: pays.actif };
    return this.paysRepo.manager.transaction(async (manager) => {
      if (dto.actif !== undefined) pays.actif = dto.actif;
      const enregistre = await manager.getRepository(Pays).save(pays);
      await this.journaliser(manager.getRepository(ActionAdmin), adminId, {
        entite: 'pays',
        entiteId: pays.code,
        details: { avant, apres: { actif: enregistre.actif } },
      });
      return enregistre;
    });
  }

  /**
   * Modifie un moyen de paiement (actif, collecte, retrait). Refusé si cela
   * laisse un pays actif sans aucun moyen de retrait.
   */
  async modifierMoyenPaiement(
    adminId: number,
    id: number,
    dto: ModifierMoyenPaiementDto,
  ): Promise<MoyenPaiement> {
    const moyen = await this.moyenRepo.findOneBy({ id });
    if (!moyen) {
      throw new NotFoundException(`Moyen de paiement introuvable : ${id}.`);
    }
    const avant = {
      actif: moyen.actif,
      collecte: moyen.collecte,
      retrait: moyen.retrait,
    };
    if (dto.actif !== undefined) moyen.actif = dto.actif;
    if (dto.collecte !== undefined) moyen.collecte = dto.collecte;
    if (dto.retrait !== undefined) moyen.retrait = dto.retrait;

    const perdRetrait =
      avant.actif && avant.retrait && !(moyen.actif && moyen.retrait);
    if (perdRetrait) {
      const pays = await this.trouver(moyen.codePays);
      if (pays.actif) {
        const autres = await this.moyenRepo.count({
          where: { codePays: pays.code, actif: true, retrait: true },
        });
        if (autres <= 1) {
          throw new BadRequestException(
            `Impossible : ${pays.nom} n'aurait plus aucun moyen de retrait. Désactivez d'abord le pays.`,
          );
        }
      }
    }

    return this.moyenRepo.manager.transaction(async (manager) => {
      const enregistre = await manager.getRepository(MoyenPaiement).save(moyen);
      await this.journaliser(manager.getRepository(ActionAdmin), adminId, {
        entite: 'moyen_paiement',
        entiteId: String(moyen.id),
        details: {
          avant,
          apres: {
            actif: enregistre.actif,
            collecte: enregistre.collecte,
            retrait: enregistre.retrait,
          },
        },
      });
      return enregistre;
    });
  }

  private async verifierMoyenDeRetrait(codePays: string): Promise<void> {
    const nombre = await this.moyenRepo.count({
      where: { codePays, actif: true, retrait: true },
    });
    if (nombre === 0) {
      throw new BadRequestException(
        "Impossible d'activer ce pays : il n'a aucun moyen de paiement actif qui permet le retrait.",
      );
    }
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
