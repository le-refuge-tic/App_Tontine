import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsPositive } from 'class-validator';
import { ApercuRetraitDto } from '../../common/dto/apercu-retrait.dto';

/** Paramètres de `GET /retraits/apercu` : le cycle choisi, puis montant ou total. */
export class ApercuRetraitCotisationDto extends ApercuRetraitDto {
  @ApiProperty({
    description: 'Cycle dont on retire l’argent (id de GET /retraits/cycles).',
  })
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  cycleId!: number;
}
