
import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { PrismaService } from '../prisma/prisma.service.js';
import { FirebaseAuthGuard } from '../auth/firebase-auth.guard.js';
import { OrganizationAccessGuard } from './organization-access.guard.js';
import { RequireOrganizationRoles } from './organization-access.decorator.js';
import { OrganizationRole } from '@prisma/client';
import { EmailVerifiedGuard } from '../auth/email-verified.guard.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { OrganizationsService } from './organizations.service.js';

interface OrganizationRequest {
  organizationMembership: {
    role: OrganizationRole;
  };
}

@ApiTags('Organizations')
@ApiBearerAuth()
@Controller('organizations')
@UseGuards(FirebaseAuthGuard, OrganizationAccessGuard, EmailVerifiedGuard)
export class OrganizationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizationsService: OrganizationsService,
  ) {}

  @Get(':organizationId')
  @ApiOperation({
    summary: 'Get an organization the current user belongs to',
  })
  async getOrganization(
    @Param('organizationId') organizationId: string,
  ) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        slug: true,
        createdAt: true,
      },
    });

    return { organization };
  }

  @Get(':organizationId/admin-access')
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
  )
  @ApiOperation({
    summary: 'Verify clinic administrator access',
  })
  checkAdminAccess(@Req() request: OrganizationRequest) {
    return {
      authorized: true,
      role: request.organizationMembership.role,
    };
  }

  @Post()
  @UseGuards(FirebaseAuthGuard, EmailVerifiedGuard)
  create(
    @Req() request: {
      appUser: { id: string; status: string };
    },
    @Body() dto: CreateOrganizationDto,
  ) {
    return this.organizationsService.create(
      request.appUser.id,
      dto,
    );
  }
}
