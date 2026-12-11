import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Membre } from '../membre/entities/membre.entity';
import { Pays } from './entities/pays.entity';
import { MoyenPaiement } from './entities/moyen-paiement.entity';
import { PaysService } from './pays.service';
import { PaysAdminController, PaysController } from './pays.controller';

/**
 * Module global : presque tous les services ont besoin du pays du membre
 * (fuseau, indicatif, devise).
 */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Pays, MoyenPaiement, Membre])],
  providers: [PaysService],
  controllers: [PaysController, PaysAdminController],
  exports: [PaysService],
})
export class PaysModule {}
