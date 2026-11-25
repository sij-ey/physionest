import { ApiProperty } from '@nestjs/swagger';
import { OrganizationRole } from '@prisma/client';
import { IsEmail, IsEnum } from 'class-validator';

export class AssignExistingMemberDto {
  @ApiProperty({
    example: 'therapist@example.com',
    description: 'Email address of an existing registered user',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    enum: [
      OrganizationRole.CLINIC_ADMIN,
      OrganizationRole.PHYSIOTHERAPIST,
      OrganizationRole.ASSISTANT,
      OrganizationRole.PATIENT,
    ],
    example: OrganizationRole.PHYSIOTHERAPIST,
  })
  @IsEnum(OrganizationRole)
  role: OrganizationRole;
}