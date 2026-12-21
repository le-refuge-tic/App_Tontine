import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Role } from '../common/enums/role.enum';
import { Membre } from '../membre/entities/membre.entity';
import { RechercheKycDto, RefuserKycDto, SoumettreKycDto } from './dto/kyc.dto';
import { TypePieceIdentite } from './entities/dossier-kyc.entity';
import { TypePhotoKyc } from './entities/piece-kyc.entity';
import { TAILLE_MAX_PHOTO_KYC } from './image.util';
import { KycService } from './kyc.service';
import type { PhotosKycRecues } from './kyc.service';

const CHAMPS_PHOTOS = Object.values(TypePhotoKyc).map((name) => ({
  name,
  maxCount: 1,
}));

/** Routes du membre : `GET /kyc/moi`, `POST /kyc`. */
@ApiTags('kyc')
@ApiBearerAuth()
@Controller('kyc')
export class KycController {
  constructor(private readonly kyc: KycService) {}

  @ApiOperation({
    summary:
      'État de mon KYC (a_faire, en_attente, verifie, refuse) et plafond de retrait sans KYC.',
  })
  @Get('moi')
  moi(@UtilisateurCourant() membre: Membre) {
    return this.kyc.etatMembre(membre.id);
  }

  @ApiOperation({
    summary:
      'Envoyer mon dossier KYC : champs texte + photos recto, verso (sauf passeport) et selfie (JPEG, PNG ou WebP, 5 Mo au plus chacune).',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: [
        'nomComplet',
        'dateNaissance',
        'adresse',
        'typePiece',
        'numeroPiece',
        'recto',
        'selfie',
      ],
      properties: {
        nomComplet: { type: 'string' },
        dateNaissance: { type: 'string', example: '1990-05-14' },
        adresse: { type: 'string' },
        typePiece: { type: 'string', enum: Object.values(TypePieceIdentite) },
        numeroPiece: { type: 'string' },
        recto: { type: 'string', format: 'binary' },
        verso: { type: 'string', format: 'binary' },
        selfie: { type: 'string', format: 'binary' },
      },
    },
  })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileFieldsInterceptor(CHAMPS_PHOTOS, {
      limits: { fileSize: TAILLE_MAX_PHOTO_KYC, files: 3, fields: 10 },
    }),
  )
  soumettre(
    @UtilisateurCourant() membre: Membre,
    @Body() dto: SoumettreKycDto,
    @UploadedFiles() fichiers: PhotosKycRecues | undefined,
  ) {
    return this.kyc.soumettre(membre.id, dto, fichiers ?? {});
  }
}

/** Routes de l'administrateur : file des dossiers, photos, décision. */
@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/kyc')
export class KycAdminController {
  constructor(private readonly kyc: KycService) {}

  @ApiOperation({
    summary:
      'Dossiers KYC d’un statut (en attente par défaut, les plus anciens d’abord).',
  })
  @Get()
  lister(@Query() filtres: RechercheKycDto) {
    return this.kyc.lister(filtres);
  }

  @ApiOperation({
    summary: 'Détail d’un dossier KYC et dossiers précédents du membre.',
  })
  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.kyc.detail(id);
  }

  @ApiOperation({
    summary:
      'Photo d’un dossier (recto, verso, selfie). Chaque lecture est journalisée.',
  })
  @Get(':id/photos/:type')
  @Header('Cache-Control', 'no-store')
  async photo(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
    @Param('type', new ParseEnumPipe(TypePhotoKyc)) type: TypePhotoKyc,
  ) {
    const { contenu, typeMime } = await this.kyc.lirePhoto(admin.id, id, type);
    return new StreamableFile(contenu, { type: typeMime });
  }

  @ApiOperation({
    summary: 'Valider un dossier en attente (journalisé, membre notifié).',
  })
  @Post(':id/valider')
  @HttpCode(HttpStatus.OK)
  valider(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.kyc.valider(admin.id, id);
  }

  @ApiOperation({
    summary:
      'Refuser un dossier en attente avec un motif montré au membre (journalisé).',
  })
  @Post(':id/refuser')
  @HttpCode(HttpStatus.OK)
  refuser(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RefuserKycDto,
  ) {
    return this.kyc.refuser(admin.id, id, dto.motif);
  }
}
