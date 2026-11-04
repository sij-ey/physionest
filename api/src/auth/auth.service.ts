import {
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';

const organizationMembershipSelect = {
  id: true,
  role: true,
  status: true,
  organization: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
} satisfies Prisma.OrganizationMembershipSelect;

type OrganizationMembershipWithOrganization =
  Prisma.OrganizationMembershipGetPayload<{
    select: typeof organizationMembershipSelect;
  }>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getMyOrganizations(userId: string) {
    const memberships: OrganizationMembershipWithOrganization[] =
      await this.prisma.organizationMembership.findMany({
        where: {
          userId,
          status: 'ACTIVE',
        },
        select: organizationMembershipSelect,
        orderBy: {
          createdAt: 'asc',
        },
      });

    return {
      organizations: memberships.map((membership) => ({
        membershipId: membership.id,
        role: membership.role,
        status: membership.status,
        organization: {
          id: membership.organization.id,
          name: membership.organization.name,
          slug: membership.organization.slug,
        },
      })),
    };
  }
}