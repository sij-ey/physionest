import {
  IsDateString,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class AssignProgramDto {
  @IsString()
  @Length(1, 100)
  patientId!: string;

  @IsDateString()
  startDate!: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}