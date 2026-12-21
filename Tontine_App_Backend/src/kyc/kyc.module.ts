import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationModule } from '../notification/notification.module';
import { ParametreSystemeModule } from '../parametre-systeme/parametre-systeme.module';
import { DossierKyc } from './entities/dossier-kyc.entity';
import { PieceKyc } from './entities/piece-kyc.entity';
import { KycAdminController, KycController } from './kyc.controller';
import { KycService } from './kyc.service';
import { PlafondRetraitKycService } from './plafond-retrait-kyc.service';
import { fournisseurStockage } from './stockage/fournisseur-stockage';

/**
 * Vérification d'identité (KYC) : dossiers, photos dans un stockage externe,
 * décision de l'administrateur, plafond des retraits sans KYC.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([DossierKyc, PieceKyc]),
    ParametreSystemeModule,
    NotificationModule,
  ],
  providers: [KycService, PlafondRetraitKycService, fournisseurStockage],
  controllers: [KycController, KycAdminController],
  exports: [PlafondRetraitKycService],
})
export class KycModule {}
