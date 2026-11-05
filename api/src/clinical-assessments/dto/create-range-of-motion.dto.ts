import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { MeasurementSide, MovementType } from '@prisma/client';

export class CreateRangeOfMotionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  bodyRegion: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  movement: string;

  @IsEnum(MeasurementSide)
  side: MeasurementSide;

  @IsEnum(MovementType)
  movementType: MovementType;

  @IsNumber()
  @Min(0)
  @Max(360)
  measurementDegrees: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
