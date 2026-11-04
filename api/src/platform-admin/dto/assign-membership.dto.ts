import { OrganizationRole } from '@prisma/client';
import { IsEmail, IsIn } from 'class-validator';

export class AssignMembershipDto {
  @IsEmail()
  email!: string;

  @IsIn([
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
  ])
  role!: OrganizationRole;
}