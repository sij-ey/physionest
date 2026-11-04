import {
  Body,
  Controller,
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
import type { Request } from 'express';
import { FirebaseAuthGuard } from '../auth/firebase-auth.guard.js';
import { EmailVerifiedGuard } from '../auth/email-verified.guard.js';
import { OrganizationAccessGuard } from './organization-access.guard.js';
import { RequireOrganizationRoles } from './organization-access.decorator.js';
import { OrganizationRole } from '@prisma/client';
import { OrganizationInvitationsService } from './organization-invitations.service.js';
import { CreateInvitationDto } from './dto/create-invitation.dto.js';
import { AcceptInvitationDto } from './dto/accept-invitation.dto.js';

type AuthenticatedRequest = Request & {
  appUser: {
    id: string;
    email: string | null;
  };
};

@ApiTags('Organization Invitations')
@ApiBearerAuth()
@Controller()
export class OrganizationInvitationsController {
  constructor(
    private readonly invitationsService: OrganizationInvitationsService,
  ) {}

  @Post('organizations/:organizationId/invitations')
  @UseGuards(
    FirebaseAuthGuard,
    EmailVerifiedGuard,
    OrganizationAccessGuard,
  )
  @RequireOrganizationRoles(
    OrganizationRole.OWNER,
    OrganizationRole.CLINIC_ADMIN,
  )
  @ApiOperation({ summary: 'Invite a staff member to a clinic' })
  create(
    @Param('organizationId') organizationId: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitationsService.create(
      organizationId,
      request.appUser.id,
      dto,
    );
  }

  @Post('invitations/accept')
  @UseGuards(FirebaseAuthGuard, EmailVerifiedGuard)
  @ApiOperation({ summary: 'Accept a clinic staff invitation' })
  accept(
    @Req() request: AuthenticatedRequest,
    @Body() dto: AcceptInvitationDto,
  ) {
    return this.invitationsService.accept(
      dto.token,
      request.appUser.id,
      request.appUser.email ?? '',
    );
  }
}