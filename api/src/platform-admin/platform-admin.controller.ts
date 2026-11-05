import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { FirebaseAuthGuard } from '../auth/firebase-auth.guard.js';
import { PlatformAdminGuard } from '../auth/platform-admin.guard.js';
import { PaginationQueryDto } from './dto/pagination-query.dto.js';
import { PlatformAdminService } from './platform-admin.service.js';
import { UpdateOrganizationStatusDto } from './dto/update-organization-status.dto.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UpdatePlatformRoleDto } from './dto/update-platform-role.dto.js';
import { PlatformAuditQueryService } from './platform-audit-query.service.js';
import { AuditLogQueryDto } from './dto/audit-log-query.dto.js';
import { MembershipQueryDto } from './dto/membership-query.dto.js';
import { InvitationQueryDto } from './dto/invitation-query.dto.js';
import { AssignMembershipDto } from './dto/assign-membership.dto.js';
import { UpdateMembershipRoleDto } from './dto/update-membership-role.dto.js';
import { UpdateMembershipStatusDto } from './dto/update-membership-status.dto.js';
import { CreatePlatformUserDto } from './dto/create-platform-user.dto.js';

interface AuthenticatedRequest extends Request {
  appUser: {
    id: string;
    platformRole: string;
  };
}

@ApiTags('Platform Administration')
@ApiBearerAuth()
@Controller('platform')
@UseGuards(FirebaseAuthGuard, PlatformAdminGuard)
export class PlatformAdminController {
  constructor(
    private readonly platformAdminService: PlatformAdminService,
    private readonly platformAuditQueryService: PlatformAuditQueryService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get platform-wide statistics' })
  getOverview() {
    return this.platformAdminService.getOverview();
  }

  @Get('organizations')
  @ApiOperation({ summary: 'List platform organizations' })
  getOrganizations(@Query() query: PaginationQueryDto) {
    return this.platformAdminService.getOrganizations(query);
  }

  @Get('organizations/:id')
  @ApiOperation({ summary: 'Get organization details' })
  getOrganization(@Param('id') id: string) {
    return this.platformAdminService.getOrganization(id);
  }

  @Get('users')
  @ApiOperation({ summary: 'List platform users' })
  getUsers(@Query() query: PaginationQueryDto) {
    return this.platformAdminService.getUsers(query);
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user details and memberships' })
  getUser(@Param('id') id: string) {
    return this.platformAdminService.getUser(id);
  }

  @Get('memberships')
  getMemberships(@Query() query: MembershipQueryDto) {
    return this.platformAdminService.getMemberships(query);
  }

    @Patch('memberships/:id/role')
    @ApiOperation({ summary: 'Change a clinic membership role' })
    updateMembershipRole(
      @Param('id') id: string,
      @Req() request: AuthenticatedRequest,
      @Body() dto: UpdateMembershipRoleDto,
    ) {
      return this.platformAdminService.updateMembershipRole(
        request.appUser.id,
        id,
        dto,
      );
    }

    @Patch('memberships/:id/status')
    @ApiOperation({ summary: 'Suspend or reactivate a clinic membership' })
    updateMembershipStatus(
      @Param('id') id: string,
      @Req() request: AuthenticatedRequest,
      @Body() dto: UpdateMembershipStatusDto,
    ) {
      return this.platformAdminService.updateMembershipStatus(
        request.appUser.id,
        id,
        dto,
      );
    }

  @Post('organizations/:id/memberships')
  @ApiOperation({
    summary: 'Assign an existing user to an organization',
  })
  assignMembership(
    @Param('id') organizationId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: AssignMembershipDto,
  ) {
    return this.platformAdminService.assignMembership(
      request.appUser.id,
      organizationId,
      dto,
    );
  }

  @Patch('organizations/:id/status')
  updateStatus(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateOrganizationStatusDto,
  ) {
    return this.platformAdminService.updateOrganizationStatus(
        request.appUser.id,
        id,
        dto.status,
    );
  }
  
    @Post('organizations')
    createOrganization(
    @Req() request: { appUser: { id: string } },
    @Body() dto: CreateOrganizationDto,
    ) {
    return this.platformAdminService.createOrganization(
        request.appUser.id,
        dto,
    );
    }

    @Patch('users/:id/status')
    updateUserStatus(
    @Param('id') id: string,
    @Req() request: { appUser: { id: string } },
    @Body() dto: UpdateUserStatusDto,
    ) {
    return this.platformAdminService.updateUserStatus(
        request.appUser.id,
        id,
        dto.status,
    );
    }

    @Patch('users/:id/platform-role')
    updatePlatformRole(
    @Param('id') id: string,
    @Req() request: { appUser: { id: string } },
    @Body() dto: UpdatePlatformRoleDto,
    ) {
    return this.platformAdminService.updatePlatformRole(
        request.appUser.id,
        id,
        dto.platformRole,
    );
  }

  @Get('audit-logs')
  getAuditLogs(@Query() query: AuditLogQueryDto) {
    return this.platformAuditQueryService.list(query);
  }

  @Get('audit-logs/:id')
  getAuditLog(@Param('id') id: string) {
    return this.platformAuditQueryService.getById(id);
  }

  @Get('invitations')
  getInvitations(@Query() query: InvitationQueryDto) {
    return this.platformAdminService.getInvitations(query);
  }

  @Post('users')
  @ApiOperation({
    summary: 'Create a user and assign them to an organization',
  })
  createPlatformUser(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreatePlatformUserDto,
  ) {
    return this.platformAdminService.createPlatformUser(
      request.appUser.id,
      dto,
    );
  }
}
