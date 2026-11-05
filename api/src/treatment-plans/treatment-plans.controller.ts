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

import { TreatmentPlansService } from './treatment-plans.service.js';

import { CreateTreatmentPlanDto } from './dto/create-treatment-plan.dto.js';
import { UpdateTreatmentPlanDto } from './dto/update-treatment-plan.dto.js';
import { UpdateTreatmentGoalDto } from './dto/update-treatment-goal.dto.js';
import { CreateTreatmentReviewDto } from './dto/create-treatment-review.dto.js';
import { UpdateTreatmentPlanStatusDto } from './dto/update-treatment-plan-status.dto.js';

interface TreatmentPlanRequest {
  appUser: {
    id: string;
  };
  organizationMembership: {
    role: OrganizationRole;
  };
}

@ApiTags('Treatment Plans')
@ApiBearerAuth()
@Controller(
  'organizations/:organizationId/patients/:patientId/treatment-plans',
)
@UseGuards(
  FirebaseAuthGuard,
  OrganizationAccessGuard,
  EmailVerifiedGuard,
)
export class TreatmentPlansController {
  constructor(
    private readonly treatmentPlansService: TreatmentPlansService,
  ) {}

  @Post()
  @RequireOrganizationRoles(OrganizationRole.PHYSIOTHERAPIST)
  @ApiOperation({ summary: 'Create a patient treatment plan' })
  async create(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Body() dto: CreateTreatmentPlanDto,
    @Req() request: TreatmentPlanRequest,
  ) {
    const plan = await this.treatmentPlansService.create(
      organizationId,
      patientId,
      request.appUser.id,
      request.organizationMembership.role,
      dto,
    );

    return { plan };
  }

  @Get()
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
  )
  @ApiOperation({ summary: 'List patient treatment plans' })
  async list(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Req() request: TreatmentPlanRequest,
  ) {
    const plans = await this.treatmentPlansService.list(
      organizationId,
      patientId,
      request.appUser.id,
      request.organizationMembership.role,
    );

    return { plans };
  }

  @Get(':planId')
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
  )
  @ApiOperation({ summary: 'Get a treatment plan' })
  async getOne(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Param('planId') planId: string,
    @Req() request: TreatmentPlanRequest,
  ) {
    const plan = await this.treatmentPlansService.getOne(
      organizationId,
      patientId,
      planId,
      request.appUser.id,
      request.organizationMembership.role,
    );

    return { plan };
  }

  @Patch(':planId')
  @RequireOrganizationRoles(OrganizationRole.PHYSIOTHERAPIST)
  @ApiOperation({ summary: 'Update a treatment plan' })
  async update(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Param('planId') planId: string,
    @Body() dto: UpdateTreatmentPlanDto,
    @Req() request: TreatmentPlanRequest,
  ) {
    const plan = await this.treatmentPlansService.update(
      organizationId,
      patientId,
      planId,
      request.appUser.id,
      request.organizationMembership.role,
      dto,
    );

    return { plan };
  }

  @Patch(':planId/goals/:goalId')
  @RequireOrganizationRoles(OrganizationRole.PHYSIOTHERAPIST)
  @ApiOperation({ summary: 'Update treatment goal progress' })
  async updateGoal(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Param('planId') planId: string,
    @Param('goalId') goalId: string,
    @Body() dto: UpdateTreatmentGoalDto,
    @Req() request: TreatmentPlanRequest,
  ) {
    const goal = await this.treatmentPlansService.updateGoal(
      organizationId,
      patientId,
      planId,
      goalId,
      request.appUser.id,
      request.organizationMembership.role,
      dto,
    );

    return { goal };
  }

  @Post(':planId/reviews')
  @RequireOrganizationRoles(OrganizationRole.PHYSIOTHERAPIST)
  @ApiOperation({ summary: 'Record a treatment plan review' })
  async addReview(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Param('planId') planId: string,
    @Body() dto: CreateTreatmentReviewDto,
    @Req() request: TreatmentPlanRequest,
  ) {
    const review = await this.treatmentPlansService.addReview(
      organizationId,
      patientId,
      planId,
      request.appUser.id,
      request.organizationMembership.role,
      dto,
    );

    return { review };
  }

  @Patch(':planId/status')
  @RequireOrganizationRoles(OrganizationRole.PHYSIOTHERAPIST)
  @ApiOperation({ summary: 'Change treatment plan status' })
  async updateStatus(
    @Param('organizationId') organizationId: string,
    @Param('patientId') patientId: string,
    @Param('planId') planId: string,
    @Body() dto: UpdateTreatmentPlanStatusDto,
    @Req() request: TreatmentPlanRequest,
  ) {
    const plan = await this.treatmentPlansService.updateStatus(
      organizationId,
      patientId,
      planId,
      request.appUser.id,
      request.organizationMembership.role,
      dto,
    );

    return { plan };
  }
}