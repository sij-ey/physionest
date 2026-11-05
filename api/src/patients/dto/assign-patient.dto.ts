import {
  IsNotEmpty,
  IsString,
  Length,
} from 'class-validator';

export class AssignPatientDto {
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  therapistUserId!: string;
}