import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { DocumentsLegauxService } from './documents-legaux.service';
import { DocumentLegal } from './types-document';

@ApiTags('documents-legaux')
@Controller('documents-legaux')
export class DocumentsLegauxController {
  constructor(private readonly service: DocumentsLegauxService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary:
      'CGU et politique de confidentialité en vigueur (type, version, titre, contenu).',
  })
  lister(): readonly DocumentLegal[] {
    return this.service.lister();
  }
}
