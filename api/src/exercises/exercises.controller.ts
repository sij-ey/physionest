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
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';
import { RequireOrganizationRoles } from '../organizations/organization-access.decorator.js';
import { CreateExerciseDto } from './dto/create-exercise.dto.js';
import { UpdateExerciseDto } from './dto/update-exercise.dto.js';
import { ExercisesService } from './exercises.service.js';
import { EmailVerifiedGuard } from '../auth/email-verified.guard.js';

@ApiTags('Exercises')
@ApiBearerAuth()
@Controller('organizations/:organizationId/exercises')
@UseGuards(FirebaseAuthGuard, OrganizationAccessGuard, EmailVerifiedGuard)
export class ExercisesController {
  constructor(private readonly exercisesService: ExercisesService) {}

  @Post()
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
  )
  @ApiOperation({ summary: 'Create an exercise in an organization' })
  create(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateExerciseDto,
    @Req() request: {
      organizationMembership: { role: OrganizationRole };
    },
  ) {
    return this.exercisesService.create(
      organizationId,
      request.organizationMembership.role,
      dto,
    );
  }

  @Get()
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
    OrganizationRole.ASSISTANT,
  )
  @ApiOperation({ summary: 'List active exercises in an organization' })
  list(
    @Param('organizationId') organizationId: string,
    @Req() request: {
      organizationMembership: { role: OrganizationRole };
    },
  ) {
    return this.exercisesService.list(
      organizationId,
      request.organizationMembership.role,
    );
  }

  @Get(':exerciseId')
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
    OrganizationRole.ASSISTANT,
  )
  @ApiOperation({ summary: 'Get an exercise in an organization' })
  get(
    @Param('organizationId') organizationId: string,
    @Param('exerciseId') exerciseId: string,
    @Req() request: {
      organizationMembership: { role: OrganizationRole };
    },
  ) {
    return this.exercisesService.get(
      organizationId,
      exerciseId,
      request.organizationMembership.role,
    );
  }

  @Patch(':exerciseId')
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
  )
  @ApiOperation({ summary: 'Update an exercise' })
  update(
    @Param('organizationId') organizationId: string,
    @Param('exerciseId') exerciseId: string,
    @Body() dto: UpdateExerciseDto,
    @Req() request: {
      organizationMembership: { role: OrganizationRole };
    },
  ) {
    return this.exercisesService.update(
      organizationId,
      exerciseId,
      request.organizationMembership.role,
      dto,
    );
  }

  @Patch(':exerciseId/archive')
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
    OrganizationRole.PHYSIOTHERAPIST,
  )
  @ApiOperation({ summary: 'Archive an exercise without deleting it' })
  archive(
    @Param('organizationId') organizationId: string,
    @Param('exerciseId') exerciseId: string,
    @Req() request: {
      organizationMembership: { role: OrganizationRole };
    },
  ) {
    return this.exercisesService.archive(
      organizationId,
      exerciseId,
      request.organizationMembership.role,
    );
  }
}