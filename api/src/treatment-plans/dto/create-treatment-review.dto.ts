import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { TreatmentReviewOutcome } from '@prisma/client';

export class CreateTreatmentReviewDto {
  @IsEnum(TreatmentReviewOutcome)
  outcome!: TreatmentReviewOutcome;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  progressSummary!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  recommendations?: string;

  @IsOptional()
  @IsDateString()
  nextReviewDate?: string;
}