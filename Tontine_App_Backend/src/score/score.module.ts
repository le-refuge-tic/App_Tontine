import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Membre } from '../membre/entities/membre.entity';
import { ParametreSystemeModule } from '../parametre-systeme/parametre-systeme.module';
import { ScoreFiabilite } from './entities/score-fiabilite.entity';
import { ScoreService } from './score.service';
import { ScoreController } from './score.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Membre, ScoreFiabilite]),
    ParametreSystemeModule,
  ],
  providers: [ScoreService],
  controllers: [ScoreController],
  exports: [ScoreService],
})
export class ScoreModule {}
