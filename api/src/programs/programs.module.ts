import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';
import { ProgramsController } from './programs.controller.js';
import { PatientProgramsController } from './patient-programs.controller.js';
import { PatientAssignmentsController } from './patient-assignments.controller.js';
import { ProgramsService } from './programs.service.js';

@Module({
  imports: [AuthModule],
  controllers: [
    ProgramsController,
    PatientProgramsController,
    PatientAssignmentsController,
  ],
  providers: [ProgramsService, OrganizationAccessGuard],
})
export class ProgramsModule {}