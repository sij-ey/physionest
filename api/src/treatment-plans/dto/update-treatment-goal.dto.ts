import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { TreatmentGoalStatus } from '@prisma/client';

export class UpdateTreatmentGoalDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  targetOutcome?: string;

  @IsOptional()
  @IsDateString()
  targetDate?: string;

  @IsOptional()
  @IsEnum(TreatmentGoalStatus)
  status?: TreatmentGoalStatus;

  @IsOptional()
  @IsDateString()
  achievedAt?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}