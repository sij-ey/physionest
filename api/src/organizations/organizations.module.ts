import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OrganizationsController } from './organizations.controller.js';
import { OrganizationAccessGuard } from './organization-access.guard.js';
import { OrganizationsService } from './organizations.service.js';
import { OrganizationInvitationsController } from './organization-invitations.controller.js';
import { OrganizationInvitationsService } from './organization-invitations.service.js';

@Module({
  imports: [AuthModule],
  controllers: [OrganizationsController, OrganizationInvitationsController],
  providers: [OrganizationAccessGuard, OrganizationsService, OrganizationInvitationsService],
  exports: [OrganizationAccessGuard, OrganizationsService, OrganizationInvitationsService],
})
export class OrganizationsModule {}
