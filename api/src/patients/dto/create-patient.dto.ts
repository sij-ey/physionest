import {
  IsDateString,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

export class CreatePatientDto {
  @IsString()
  @Length(1, 100)
  @Matches(/\S/, { message: 'First name cannot be blank' })
  firstName!: string;

  @IsString()
  @Length(1, 100)
  @Matches(/\S/, { message: 'Last name cannot be blank' })
  lastName!: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;
}