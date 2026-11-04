import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ProgramItemDto {
  @IsOptional()
  @IsString()
  exerciseId?: string;

  @IsString()
  @Length(2, 150)
  @Matches(/\S/)
  exerciseTitle!: string;

  @IsString()
  @Length(3, 5000)
  @Matches(/\S/)
  exerciseInstructions!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  sets?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  repetitions?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  holdSeconds?: number;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  frequency?: string;

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  notes?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class CreateProgramDto {
  @IsString()
  @Length(2, 150)
  @Matches(/\S/)
  title!: string;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ProgramItemDto)
  items!: ProgramItemDto[];
}