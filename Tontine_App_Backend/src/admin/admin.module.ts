import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Membre } from '../membre/entities/membre.entity';
import { Transaction } from '../transaction/entities/transaction.entity';
import { JetonRafraichissementModule } from '../jeton-rafraichissement/jeton-rafraichissement.module';
import { AuthModule } from '../auth/auth.module';
import { ActionAdmin } from './entities/action-admin.entity';
import { AdminController } from './admin.controller';
import { AuthAdminController } from './auth-admin.controller';
import { AdminService } from './admin.service';
import { SuppressionsAdminService } from './suppressions-admin.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Membre, Transaction, ActionAdmin]),
    JetonRafraichissementModule,
    AuthModule,
  ],
  controllers: [AuthAdminController, AdminController],
  providers: [AdminService, SuppressionsAdminService],
})
export class AdminModule {}
