import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { LONGUEUR_MAX_URL_RETOUR } from '../utils/retour-paiement.util';

/**
 * Champ commun aux demandes de dépôt : adresse de l'application à rouvrir
 * après le paiement FedaPay. Facultatif (anciennes versions de l'app).
 * Une adresse dont le schéma n'est pas autorisé est ignorée sans erreur :
 * la page de retour simple est alors affichée.
 */
export class AvecUrlRetourDto {
  @ApiPropertyOptional({
    example: 'tontinemobile://paiement-retour',
    description:
      "Adresse de l'application à rouvrir après le paiement (schémas tontinemobile, exp, exps). Absente = page « vous pouvez fermer cette page ».",
    maxLength: LONGUEUR_MAX_URL_RETOUR,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LONGUEUR_MAX_URL_RETOUR)
  urlRetour?: string;
}
