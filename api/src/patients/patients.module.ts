import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';
import { PatientsController } from './patients.controller.js';
import { PatientsService } from './patients.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PatientsController],
  providers: [PatientsService, OrganizationAccessGuard],
})
export class PatientsModule {}