import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrganizationRole } from '@prisma/client';
import { FirebaseAuthGuard } from '../auth/firebase-auth.guard.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';
import { RequireOrganizationRoles } from '../organizations/organization-access.decorator.js';
import { ProgramsService } from './programs.service.js';
import { EmailVerifiedGuard } from '../auth/email-verified.guard.js';

const CLINICAL_ROLES = [
  OrganizationRole.OWNER,
  OrganizationRole.CLINIC_ADMIN,
  OrganizationRole.PHYSIOTHERAPIST,
];

@Controller('organizations/:organizationId/patients/:patientId/assignments')
@ApiTags('Patient Assignments')
@ApiBearerAuth()
@UseGuards(FirebaseAuthGuard, OrganizationAccessGuard, EmailVerifiedGuard)
export class PatientAssignmentsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get()
  @RequireOrganizationRoles(...CLINICAL_ROLES)
  @ApiOperation({ summary: 'List assignments for an authorized patient' })
  list(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Req() req: {
      appUser: { id: string };
      organizationMembership: { role: OrganizationRole };
    },
  ) {
    return this.programsService.listPatientAssignments(
      organizationId,
      patientId,
      req.organizationMembership.role,
      req.appUser.id,
    );
  }
}