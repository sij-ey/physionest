import { OrganizationRole } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateMembershipRoleDto {
  @IsEnum(OrganizationRole)
  role!: OrganizationRole;
}