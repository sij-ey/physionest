import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OrganizationRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { ORGANIZATION_ROLES_KEY } from './organization-access.decorator.js';

interface OrganizationRequest {
  params: {
    organizationId?: string;
  };
  appUser: {
    id: string;
    platformRole?: string;
  };
  organizationMembership?: {
    id: string;
    organizationId: string;
    userId: string;
    role: OrganizationRole;
  };
}

@Injectable()
export class OrganizationAccessGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<OrganizationRequest>();

    const organizationId = request.params.organizationId;
    const userId = request.appUser?.id;

    // // Allow platform SUPER_ADMIN to bypass organization membership checks
    // if (request.appUser?.platformRole === 'SUPER_ADMIN') {
    //   return true;
    // }

    if (!userId || !organizationId) {
      throw new ForbiddenException(
        'Organization access could not be verified',
      );
    }

    const membership =
      await this.prisma.organizationMembership.findFirst({
        where: {
          userId,
          organizationId,
          status: 'ACTIVE',
        },
        select: {
          id: true,
          userId: true,
          organizationId: true,
          role: true,
        },
      });

    if (!membership) {
      throw new ForbiddenException(
        'You do not have access to this organization',
      );
    }

    const requiredRoles =
      this.reflector.getAllAndOverride<OrganizationRole[]>(
        ORGANIZATION_ROLES_KEY,
        [context.getHandler(), context.getClass()],
      );

    if (
      requiredRoles?.length &&
      !requiredRoles.includes(membership.role)
    ) {
      throw new ForbiddenException(
        'Your organization role cannot perform this action',
      );
    }

    request.organizationMembership = membership;
    return true;
  }
}