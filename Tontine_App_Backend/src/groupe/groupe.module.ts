import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FedapayModule } from '../fedapay/fedapay.module';
import { KycModule } from '../kyc/kyc.module';
import { Membre } from '../membre/entities/membre.entity';
import { ParametreSystemeModule } from '../parametre-systeme/parametre-systeme.module';
import { RetraitModule } from '../retrait/retrait.module';
import { Transaction } from '../transaction/entities/transaction.entity';
import { Groupe } from './entities/groupe.entity';
import { GroupeAdminController } from './groupe-admin.controller';
import { GroupeAdminService } from './groupe-admin.service';
import { GroupeController } from './groupe.controller';
import { GroupeService } from './groupe.service';
import { RetraitGroupeService } from './retrait-groupe.service';
import { TachesGroupeService } from './taches-groupe.service';
import { VersementGroupeService } from './versement-groupe.service';

/** Tontine de groupe : formation, ordre, calendrier (lot 1) et argent (lot 2). */
@Module({
  imports: [
    TypeOrmModule.forFeature([Groupe, Transaction, Membre]),
    ParametreSystemeModule,
    FedapayModule,
    KycModule,
    RetraitModule,
  ],
  providers: [
    GroupeService,
    GroupeAdminService,
    VersementGroupeService,
    RetraitGroupeService,
    TachesGroupeService,
  ],
  controllers: [GroupeController, GroupeAdminController],
})
export class GroupeModule {}
