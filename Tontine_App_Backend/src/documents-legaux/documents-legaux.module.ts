import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AcceptationDocument } from './entities/acceptation-document.entity';
import { DocumentsLegauxService } from './documents-legaux.service';
import { DocumentsLegauxController } from './documents-legaux.controller';

@Module({
  imports: [TypeOrmModule.forFeature([AcceptationDocument])],
  providers: [DocumentsLegauxService],
  controllers: [DocumentsLegauxController],
  exports: [DocumentsLegauxService],
})
export class DocumentsLegauxModule {}
