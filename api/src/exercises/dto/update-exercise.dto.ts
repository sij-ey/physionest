import {
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { ExerciseDifficulty } from '@prisma/client';

export class UpdateExerciseDto {
  @IsOptional()
  @IsString()
  @Length(2, 150)
  @Matches(/\S/, { message: 'Title cannot be blank' })
  title?: string;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;

  @IsOptional()
  @IsString()
  @Length(3, 5000)
  @Matches(/\S/, { message: 'Instructions cannot be blank' })
  instructions?: string;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  bodyRegion?: string;

  @IsOptional()
  @IsEnum(ExerciseDifficulty)
  difficulty?: ExerciseDifficulty;

  @IsOptional()
  @IsString()
  @Length(1, 250)
  equipment?: string;
}