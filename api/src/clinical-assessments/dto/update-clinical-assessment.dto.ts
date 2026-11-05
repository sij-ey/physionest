
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ClinicalAssessmentType } from '@prisma/client';
import { CreateRangeOfMotionDto } from './create-range-of-motion.dto.js';

export class UpdateClinicalAssessmentDto {
  @IsOptional()
  @IsEnum(ClinicalAssessmentType)
  assessmentType?: ClinicalAssessmentType;

  @IsOptional()
  @IsDateString()
  assessedAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  subjectiveNotes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  objectiveNotes?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  painScore?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  painLocation?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  painDescription?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  functionalLimitations?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  clinicalImpression?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  treatmentRecommendations?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateRangeOfMotionDto)
  measurements?: CreateRangeOfMotionDto[];
}
