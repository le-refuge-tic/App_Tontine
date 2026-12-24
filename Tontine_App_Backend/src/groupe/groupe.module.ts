import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ParametreSystemeModule } from '../parametre-systeme/parametre-systeme.module';
import { Groupe } from './entities/groupe.entity';
import { GroupeController } from './groupe.controller';
import { GroupeService } from './groupe.service';

/** Tontine de groupe. Lot 1 : formation, ordre et calendrier, sans argent. */
@Module({
  imports: [TypeOrmModule.forFeature([Groupe]), ParametreSystemeModule],
  providers: [GroupeService],
  controllers: [GroupeController],
})
export class GroupeModule {}
