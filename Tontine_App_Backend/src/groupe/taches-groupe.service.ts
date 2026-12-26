import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { mettreAJourGroupe } from './argent-groupe';
import { Groupe, StatutGroupe } from './entities/groupe.entity';

/**
 * Clôture des tours et rappels, toutes les heures (chaque pays a son minuit)
 * et au démarrage : l'hébergement gratuit endort le serveur.
 */
@Injectable()
export class TachesGroupeService implements OnApplicationBootstrap {
  private readonly logger = new Logger(TachesGroupeService.name);

  constructor(
    @InjectRepository(Groupe)
    private readonly groupeRepo: Repository<Groupe>,
  ) {}

  onApplicationBootstrap(): void {
    void this.mettreAJourGroupes();
  }

  @Cron('10 * * * *', { name: 'tours-groupes', waitForCompletion: true })
  async mettreAJourGroupes(): Promise<void> {
    try {
      const groupes = await this.groupeRepo.find({
        select: { id: true },
        where: { statut: StatutGroupe.LANCE },
      });
      // Une transaction par groupe : une erreur n'arrête pas les autres.
      for (const { id } of groupes) {
        try {
          await this.groupeRepo.manager.transaction((manager) =>
            mettreAJourGroupe(manager, id),
          );
        } catch (err: unknown) {
          this.logger.error(
            `Mise à jour du groupe ${id} impossible : ${(err as Error).message}`,
          );
        }
      }
    } catch (err: unknown) {
      this.logger.error(
        `Lecture des groupes impossible : ${(err as Error).message}`,
      );
    }
  }
}
