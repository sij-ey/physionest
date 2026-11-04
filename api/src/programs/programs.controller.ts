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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrganizationRole } from '@prisma/client';
import { FirebaseAuthGuard } from '../auth/firebase-auth.guard.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';
import { RequireOrganizationRoles } from '../organizations/organization-access.decorator.js';
import { CreateProgramDto } from './dto/create-program.dto.js';
import { AssignProgramDto } from './dto/assign-program.dto.js';
import { ProgramsService } from './programs.service.js';
import { EmailVerifiedGuard } from '../auth/email-verified.guard.js';

interface OrganizationRequest {
  appUser: { id: string };
  organizationMembership: { role: OrganizationRole };
}

const CLINICAL_ROLES = [
  OrganizationRole.OWNER,
  OrganizationRole.CLINIC_ADMIN,
  OrganizationRole.PHYSIOTHERAPIST,
];

@Controller('organizations/:organizationId/programs')
@ApiTags('Exercise Programs')
@ApiBearerAuth()
@UseGuards(FirebaseAuthGuard, OrganizationAccessGuard, EmailVerifiedGuard)
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get()
  @RequireOrganizationRoles(...CLINICAL_ROLES)
  @ApiOperation({ summary: 'List active exercise programs' })
  list(
    @Param('organizationId') organizationId: string,
    @Req() req: OrganizationRequest,
  ) {
    return this.programsService.list(
      organizationId,
      req.organizationMembership.role,
    );
  }

  @Get(':programId')
  @RequireOrganizationRoles(...CLINICAL_ROLES)
  @ApiOperation({ summary: 'Get an exercise program and its versions' })
  get(
    @Param('organizationId') organizationId: string,
    @Param('programId') programId: string,
    @Req() req: OrganizationRequest,
  ) {
    return this.programsService.get(
      organizationId,
      programId,
      req.organizationMembership.role,
    );
  }
  
  @Post()
  @RequireOrganizationRoles(...CLINICAL_ROLES)
  @ApiOperation({ summary: 'Create a draft exercise program' })
  create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateProgramDto,
    @Req() req: OrganizationRequest,
  ) {
    return this.programsService.create(
      organizationId,
      req.appUser.id,
      req.organizationMembership.role,
      dto,
    );
  }

  @Post(':programId/publish')
  @RequireOrganizationRoles(...CLINICAL_ROLES)
  @ApiOperation({ summary: 'Publish the current draft version' })
  publish(
    @Param('organizationId') organizationId: string,
    @Param('programId') programId: string,
    @Req() req: OrganizationRequest,
  ) {
    return this.programsService.publish(
      organizationId,
      programId,
      req.appUser.id,
      req.organizationMembership.role,
    );
  }

    @Post(':programId/assignments')
    @RequireOrganizationRoles(...CLINICAL_ROLES)
    @ApiOperation({ summary: 'Assign a published program to a patient' })
    assign(
        @Param('organizationId') organizationId: string,
        @Param('programId') programId: string,
        @Body() dto: AssignProgramDto,
        @Req() req: OrganizationRequest,
    ) {
        return this.programsService.assign(
        organizationId,
        programId,
        dto.patientId,
        req.appUser.id,
        req.organizationMembership.role,
        dto,
        );
    }

    @Patch(':programId/draft')
    @RequireOrganizationRoles(...CLINICAL_ROLES)
    @ApiOperation({
    summary: 'Update a draft or create a new revision of a published program',
    })
    saveDraft(
    @Param('organizationId') organizationId: string,
    @Param('programId') programId: string,
    @Body() dto: CreateProgramDto,
    @Req() req: OrganizationRequest,
    ) {
    return this.programsService.saveDraft(
        organizationId,
        programId,
        req.appUser.id,
        req.organizationMembership.role,
        dto,
    );
    }
}