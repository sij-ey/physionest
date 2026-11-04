import {
  IsEmail,
  IsIn,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateInvitationDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @IsIn(['CLINIC_ADMIN', 'PHYSIOTHERAPIST', 'ASSISTANT'])
  role!: 'CLINIC_ADMIN' | 'PHYSIOTHERAPIST' | 'ASSISTANT';
}