import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';

import { TreatmentPlansController } from './treatment-plans.controller.js';
import { TreatmentPlansService } from './treatment-plans.service.js';

@Module({
  imports: [AuthModule],
  controllers: [TreatmentPlansController],
  providers: [
    TreatmentPlansService,
    OrganizationAccessGuard,
  ],
})
export class TreatmentPlansModule {}