import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

import { CreateTreatmentGoalDto } from './create-treatment-goal.dto.js';
import { CreateTreatmentInterventionDto } from './create-treatment-intervention.dto.js';

export class CreateTreatmentPlanDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  diagnosis?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  clinicalNotes?: string;

  @IsOptional()
  @IsString()
  clinicalAssessmentId?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  targetEndDate?: string;

  @IsOptional()
  @IsDateString()
  nextReviewDate?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  frequencyPerWeek?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTreatmentGoalDto)
  goals!: CreateTreatmentGoalDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTreatmentInterventionDto)
  interventions!: CreateTreatmentInterventionDto[];
}