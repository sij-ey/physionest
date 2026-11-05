
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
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
import { EmailVerifiedGuard } from '../auth/email-verified.guard.js';
import { RequireOrganizationRoles } from '../organizations/organization-access.decorator.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';

import { ClinicalAssessmentsService } from './clinical-assessments.service.js';
import { CreateClinicalAssessmentDto } from './dto/create-clinical-assessment.dto.js';
import { UpdateClinicalAssessmentDto } from './dto/update-clinical-assessment.dto.js';

interface AssessmentRequest {
  appUser: {
    id: string;
  };
  organizationMembership: {
    role: OrganizationRole;
  };
}

@ApiTags('Clinical Assessments')
@ApiBearerAuth()
@Controller(
  'organizations/:organizationId/patients/:patientId/assessments',
)
@UseGuards(
  FirebaseAuthGuard,
  OrganizationAccessGuard,
  EmailVerifiedGuard,
)
export class ClinicalAssessmentsController {
  constructor(
    private readonly assessmentsService: ClinicalAssessmentsService,
  ) {}

  @Post()
  @RequireOrganizationRoles(OrganizationRole.PHYSIOTHERAPIST)
  @ApiOperation({ summary: 'Create a clinical assessment' })
  async create(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Body() dto: CreateClinicalAssessmentDto,
    @Req() request: AssessmentRequest,
  ) {
    const assessment = await this.assessmentsService.create(
      organizationId,
      patientId,
      request.appUser.id,
      request.organizationMembership.role,
      dto,
    );

    return { assessment };
  }

  @Get()
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
  )
  @ApiOperation({ summary: 'List a patient’s clinical assessments' })
  async list(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Req() request: AssessmentRequest,
  ) {
    const assessments = await this.assessmentsService.list(
      organizationId,
      patientId,
      request.appUser.id,
      request.organizationMembership.role,
    );

    return { assessments };
  }

  @Get(':assessmentId')
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
  )
  @ApiOperation({ summary: 'Get a specific clinical assessment' })
  async getOne(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Param('assessmentId') assessmentId: string,
    @Req() request: AssessmentRequest,
  ) {
    const assessment = await this.assessmentsService.getOne(
      organizationId,
      patientId,
      assessmentId,
      request.appUser.id,
      request.organizationMembership.role,
    );

    return { assessment };
  }

  @Patch(':assessmentId')
  @RequireOrganizationRoles(OrganizationRole.PHYSIOTHERAPIST)
  @ApiOperation({ summary: 'Update an assessment created by you' })
  async update(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Param('assessmentId') assessmentId: string,
    @Body() dto: UpdateClinicalAssessmentDto,
    @Req() request: AssessmentRequest,
  ) {
    const assessment = await this.assessmentsService.update(
      organizationId,
      patientId,
      assessmentId,
      request.appUser.id,
      request.organizationMembership.role,
      dto,
    );

    return { assessment };
  }
}
