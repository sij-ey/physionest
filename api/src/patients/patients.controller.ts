
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { OrganizationRole } from '@prisma/client';

import { FirebaseAuthGuard } from '../auth/firebase-auth.guard.js';
import {
  RequireOrganizationRoles,
} from '../organizations/organization-access.decorator.js';
import {
  OrganizationAccessGuard,
} from '../organizations/organization-access.guard.js';
import { CreatePatientDto } from './dto/create-patient.dto.js';
import { PatientsService } from './patients.service.js';
import { EmailVerifiedGuard } from '../auth/email-verified.guard.js';

interface PatientRequest {
  appUser: {
    id: string;
  };
  organizationMembership: {
    role: OrganizationRole;
  };
}

@ApiTags('Patients')
@ApiBearerAuth()
@Controller('organizations/:organizationId/patients')
@UseGuards(FirebaseAuthGuard, OrganizationAccessGuard, EmailVerifiedGuard)
export class PatientsController {
  constructor(
    private readonly patientsService: PatientsService,
  ) {}

  @Post()
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
  )
  @ApiOperation({ summary: 'Create a patient in a clinic' })
  async create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreatePatientDto,
    @Req() request: PatientRequest,
  ) {
    const patient = await this.patientsService.create(
      organizationId,
      request.appUser.id,
      request.organizationMembership.role,
      dto,
    );

    return { patient };
  }

  @Get()
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
  )
  @ApiOperation({
    summary: 'List patients visible to the current clinic member',
  })
  async list(
    @Param('organizationId') organizationId: string,
    @Req() request: PatientRequest,
  ) {
    const patients = await this.patientsService.list(
      organizationId,
      request.appUser.id,
      request.organizationMembership.role,
    );

    return { patients };
  }
}
