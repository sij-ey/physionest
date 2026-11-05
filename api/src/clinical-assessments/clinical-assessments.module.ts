import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';

import { ClinicalAssessmentsController } from './clinical-assessments.controller.js';
import { ClinicalAssessmentsService } from './clinical-assessments.service.js';

@Module({
  imports: [AuthModule],
  controllers: [ClinicalAssessmentsController],
  providers: [
    ClinicalAssessmentsService,
    OrganizationAccessGuard,
  ],
})
export class ClinicalAssessmentsModule {}
