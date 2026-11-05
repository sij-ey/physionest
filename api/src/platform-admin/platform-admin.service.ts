import {
  AccountStatus,
  PlatformRole,
  OrganizationStatus,
  AuditEventType,
  MembershipStatus,
  OrganizationRole,
  Prisma,
} from '@prisma/client';
import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FirebaseAdminService } from '../auth/firebase-admin.service.js';
import { CreatePlatformUserDto } from './dto/create-platform-user.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PaginationQueryDto } from './dto/pagination-query.dto.js';
import { PlatformAdminAuditService } from './platform-admin-audit.service.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationStatusDto } from './dto/update-organization-status.dto.js';
import { MembershipQueryDto } from './dto/membership-query.dto.js';
import { InvitationQueryDto } from './dto/invitation-query.dto.js';
import { AssignMembershipDto } from './dto/assign-membership.dto.js';
import { UpdateMembershipRoleDto } from './dto/update-membership-role.dto.js';
import { UpdateMembershipStatusDto } from './dto/update-membership-status.dto.js';

@Injectable()
export class PlatformAdminService {
  private readonly logger = new Logger(PlatformAdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PlatformAdminAuditService,
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly config: ConfigService,
  ) {}

  private pagination(query: PaginationQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number(query.limit) || 20),
    );

    return {
      page,
      limit,
      skip: (page - 1) * limit,
    };
  }
  
    async createOrganization(
    actorUserId: string,
    dto: CreateOrganizationDto,
    ) {
    const name = dto.name.trim();
    const slug = dto.slug.trim().toLowerCase();

    const existing = await this.prisma.organization.findUnique({
        where: { slug },
        select: { id: true },
    });

    if (existing) {
        throw new ConflictException(
        'An organization with this slug already exists.',
        );
    }

    return this.prisma.$transaction(async (tx) => {
        const organization = await tx.organization.create({
        data: {
            name,
            slug,
            status: OrganizationStatus.ACTIVE,
        },
        });

        await tx.auditEvent.create({
        data: {
            actorUserId,
            targetType: 'Organization',
            targetId: organization.id,
            eventType: AuditEventType.ORGANIZATION_CREATED,
            details: {
            name,
            slug,
            source: 'PLATFORM_ADMIN',
            },
        },
        });

        return organization;
    });
   }

   async createPlatformUser(
    actorUserId: string,
    dto: CreatePlatformUserDto,
  ) {
    const email = dto.email.trim().toLowerCase();
    const displayName = dto.displayName.trim();

    if (!displayName) {
      throw new BadRequestException('Display name is required.');
    }

    // Check for an existing application account.
    const existingUser = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: email,
          mode: 'insensitive',
        },
      },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException(
        'An application account already exists with this email.',
      );
    }

    // Confirm that the selected clinic exists and is active.
    const organization = await this.prisma.organization.findUnique({
      where: { id: dto.organizationId },
      select: {
        id: true,
        name: true,
        status: true,
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }

    if (organization.status !== OrganizationStatus.ACTIVE) {
      throw new BadRequestException(
        'Users cannot be assigned to a suspended organization.',
      );
    }

    // Email verification bypass is permitted only when explicitly
    // enabled outside production.
    const emailVerified =
      this.config.get<string>('NODE_ENV') !== 'production' &&
      this.config.get<string>(
        'PLATFORM_PROVISION_TEST_USERS_VERIFIED',
      ) === 'true';

    // Create the Firebase account first.
    let firebaseUser;

    try {
      firebaseUser = await this.firebaseAdmin.auth.createUser({
        email,
        password: dto.password,
        displayName,
        emailVerified,
        disabled: false,
      });
    } catch (error) {
      const firebaseError = error as { code?: string };

      if (firebaseError.code === 'auth/email-already-exists') {
        throw new ConflictException(
          'A Firebase account already exists with this email.',
        );
      }

      if (
        firebaseError.code === 'auth/invalid-password' ||
        firebaseError.code === 'auth/invalid-email'
      ) {
        throw new BadRequestException(
          'Firebase rejected the supplied account details.',
        );
      }

      this.logger.error('Firebase user provisioning failed.');
      throw new InternalServerErrorException(
        'Unable to create the Firebase account.',
      );
    }

    try {
      // Create the application user, clinic membership and audit
      // records together in one database transaction.
      return await this.prisma.$transaction(async (tx) => {
        const currentOrganization = await tx.organization.findUnique({
          where: { id: dto.organizationId },
          select: { id: true, status: true },
        });

        if (
          !currentOrganization ||
          currentOrganization.status !== OrganizationStatus.ACTIVE
        ) {
          throw new BadRequestException(
            'The selected organization is no longer active.',
          );
        }

        const user = await tx.user.create({
          data: {
            firebaseUid: firebaseUser.uid,
            email,
            displayName,
            status: AccountStatus.ACTIVE,
            platformRole: PlatformRole.USER,
          },
          select: {
            id: true,
            email: true,
            displayName: true,
            status: true,
            platformRole: true,
            createdAt: true,
          },
        });

        const membership = await tx.organizationMembership.create({
          data: {
            userId: user.id,
            organizationId: dto.organizationId,
            role: dto.role,
            status: MembershipStatus.ACTIVE,
          },
          include: {
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        });

        await tx.auditEvent.createMany({
          data: [
            {
              actorUserId,
              targetType: 'User',
              targetId: user.id,
              eventType: AuditEventType.USER_CREATED,
              details: {
                email,
                displayName,
                source: 'PLATFORM_ADMIN',
              },
            },
            {
              actorUserId,
              targetType: 'OrganizationMembership',
              targetId: membership.id,
              eventType: AuditEventType.MEMBERSHIP_CREATED,
              details: {
                email,
                role: dto.role,
                organizationId: dto.organizationId,
                organizationName: organization.name,
                status: MembershipStatus.ACTIVE,
                source: 'PLATFORM_ADMIN',
              },
            },
          ],
        });

        return {
          user,
          membership,
        };
      });
    } catch (error) {
      // The Firebase account must not be left orphaned if the
      // PostgreSQL transaction fails.
      try {
        await this.firebaseAdmin.auth.deleteUser(firebaseUser.uid);
      } catch {
        this.logger.error(
          `Could not clean up Firebase account ${firebaseUser.uid} after database provisioning failed.`,
        );
      }

      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException(
            'An account with these details already exists.',
          );
        }
      }

      throw error;
    }
  }

  async getOverview() {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      totalOrganizations,
      totalMemberships,
      activeMemberships,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({
        where: { status: 'ACTIVE' },
      }),
      this.prisma.user.count({
        where: { status: 'SUSPENDED' },
      }),
      this.prisma.organization.count(),
      this.prisma.organizationMembership.count(),
      this.prisma.organizationMembership.count({
        where: { status: 'ACTIVE' },
      }),
    ]);

    return {
      users: {
        total: totalUsers,
        active: activeUsers,
        suspended: suspendedUsers,
      },
      organizations: {
        total: totalOrganizations,
      },
      memberships: {
        total: totalMemberships,
        active: activeMemberships,
      },
    };
  }

  async getOrganizations(query: PaginationQueryDto) {
    const { page, limit, skip } = this.pagination(query);
    const search = query.search?.trim();

    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { slug: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.organization.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: { memberships: true },
          },
        },
      }),
      this.prisma.organization.count({ where }),
    ]);

    return {
      items: items.map(({ _count, ...organization }) => ({
        ...organization,
        membershipCount: _count.memberships,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getOrganization(id: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id },
      include: {
        memberships: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                displayName: true,
                status: true,
                platformRole: true,
              },
            },
          },
        },
        _count: {
          select: { memberships: true },
        },
      },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }

    return {
      ...organization,
      membershipCount: organization._count.memberships,
    };
  }

  async getUsers(query: PaginationQueryDto) {
    const { page, limit, skip } = this.pagination(query);
    const search = query.search?.trim();

    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' as const } },
            {
              displayName: {
                contains: search,
                mode: 'insensitive' as const,
              },
            },
            { firebaseUid: { contains: search } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          displayName: true,
          status: true,
          platformRole: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: { memberships: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: items.map(({ _count, ...user }) => ({
        ...user,
        membershipCount: _count.memberships,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        platformRole: true,
        createdAt: true,
        updatedAt: true,
        memberships: {
          orderBy: { createdAt: 'desc' },
          include: {
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return user;
  }

  
async updateUserStatus(
  actorUserId: string,
  userId: string,
  status: AccountStatus,
) {
  if (actorUserId === userId) {
    throw new ForbiddenException(
      'You cannot change your own account status from this endpoint.',
    );
  }

  return this.prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        platformRole: true,
    },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    if (user.status === status) {
      return user;
    }

    if (
      user.platformRole === PlatformRole.SUPER_ADMIN &&
      user.status === AccountStatus.ACTIVE &&
      status !== AccountStatus.ACTIVE
    ) {
      const activeAdmins = await tx.user.count({
        where: {
          platformRole: PlatformRole.SUPER_ADMIN,
          status: AccountStatus.ACTIVE,
        },
      });

      if (activeAdmins <= 1) {
        throw new BadRequestException(
          'The last active platform administrator cannot be suspended or deactivated.',
        );
      }
    }

    const updated = await tx.user.update({
      where: { id: userId },
      data: { status },
    });

    await tx.auditEvent.create({
      data: {
        actorUserId,
        targetType: 'User',
        targetId: userId,
        eventType: AuditEventType.USER_STATUS_CHANGED,
        details: {
          previous: user.status,
          current: status,
        },
      },
    });

    return updated;
  });
}

async updatePlatformRole(
    actorUserId: string,
    userId: string,
    platformRole: PlatformRole,
    ) {
    if (actorUserId === userId) {
        throw new ForbiddenException(
        'You cannot change your own platform role.',
        );
    }

    return this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
        where: { id: userId },
        
        });

        if (!user) {
        throw new NotFoundException('User not found.');
        }

        if (user.platformRole === platformRole) {
        return user;
        }

        if (
        user.platformRole === PlatformRole.SUPER_ADMIN &&
        user.status === AccountStatus.ACTIVE &&
        platformRole !== PlatformRole.SUPER_ADMIN
        ) {
        const activeAdmins = await tx.user.count({
            where: {
            platformRole: PlatformRole.SUPER_ADMIN,
            status: AccountStatus.ACTIVE,
            },
        });

        if (activeAdmins <= 1) {
            throw new BadRequestException(
            'The last active platform administrator cannot be demoted.',
            );
        }
        }

        const updated = await tx.user.update({
        where: { id: userId },
        data: { platformRole },
        });

        await tx.auditEvent.create({
        data: {
            actorUserId,
            targetType: 'User',
            targetId: userId,
            eventType: AuditEventType.PLATFORM_ROLE_CHANGED,
            details: {
            previous: user.platformRole,
            current: platformRole,
            },
        },
        });

        return updated;
    });
  }

  async assignMembership(
    actorUserId: string,
    organizationId: string,
    dto: AssignMembershipDto,
  ) {
    const email = dto.email.trim().toLowerCase();
    const role = dto.role;

    return this.prisma.$transaction(async (tx) => {
      // Confirm that the organization exists and is active.
      const organization = await tx.organization.findUnique({
        where: { id: organizationId },
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
        },
      });

      if (!organization) {
        throw new NotFoundException('Organization not found.');
      }

      if (organization.status !== OrganizationStatus.ACTIVE) {
        throw new BadRequestException(
          'You cannot assign members to a suspended organization.',
        );
      }

      // Find an existing registered user by email.
      const user = await tx.user.findFirst({
        where: {
          email: {
            equals: email,
            mode: 'insensitive',
          },
        },
        select: {
          id: true,
          email: true,
          displayName: true,
          firebaseUid: true,
          status: true,
        },
      });

      if (!user) {
        throw new NotFoundException(
          'No registered user was found with this email. The user must register first.',
        );
      }

      if (!user.firebaseUid) {
        throw new BadRequestException(
          'This user does not have a linked Firebase account.',
        );
      }

      if (user.status !== AccountStatus.ACTIVE) {
        throw new BadRequestException(
          'This user account is not active.',
        );
      }

      // Prevent duplicate memberships.
      const existingMembership =
        await tx.organizationMembership.findUnique({
          where: {
            userId_organizationId: {
              userId: user.id,
              organizationId,
            },
          },
        });

      if (existingMembership) {
        throw new ConflictException(
          `This user already has a ${existingMembership.status.toLowerCase()} membership in this organization. Review the existing membership instead of creating another one.`,
        );
      }

      // Create the active clinic membership.
      const membership = await tx.organizationMembership.create({
        data: {
          userId: user.id,
          organizationId,
          role,
          status: MembershipStatus.ACTIVE,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
            },
          },
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });

      // Record the assignment in the same transaction.
      await tx.auditEvent.create({
        data: {
          actorUserId,
          targetType: 'OrganizationMembership',
          targetId: membership.id,
          eventType: AuditEventType.MEMBERSHIP_CREATED,
          details: {
            email,
            role,
            status: MembershipStatus.ACTIVE,
            organizationId,
            organizationName: organization.name,
            source: 'PLATFORM_ADMIN',
          },
        },
      });

      return membership;
    });
  }

  async updateMembershipRole(
    actorUserId: string,
    membershipId: string,
    dto: UpdateMembershipRoleDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const membership = await tx.organizationMembership.findUnique({
        where: { id: membershipId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
            },
          },
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });

      if (!membership) {
        throw new NotFoundException('Membership not found.');
      }

      if (membership.userId === actorUserId) {
        throw new ForbiddenException(
          'You cannot change your own clinic membership role.',
        );
      }

      if (membership.role === dto.role) {
        return membership;
      }

      if (
        membership.role === OrganizationRole.OWNER &&
        membership.status === MembershipStatus.ACTIVE &&
        dto.role !== OrganizationRole.OWNER
      ) {
        const activeOwners = await tx.organizationMembership.count({
          where: {
            organizationId: membership.organizationId,
            role: OrganizationRole.OWNER,
            status: MembershipStatus.ACTIVE,
          },
        });

        if (activeOwners <= 1) {
          throw new BadRequestException(
            'The last active clinic owner cannot be demoted. Assign another owner first.',
          );
        }
      }

      const updated = await tx.organizationMembership.update({
        where: { id: membershipId },
        data: { role: dto.role },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
            },
          },
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });

      await tx.auditEvent.create({
        data: {
          actorUserId,
          targetType: 'OrganizationMembership',
          targetId: membershipId,
          eventType: AuditEventType.MEMBERSHIP_ROLE_CHANGED,
          details: {
            organizationId: membership.organizationId,
            userId: membership.userId,
            previous: membership.role,
            current: dto.role,
          },
        },
      });

      return updated;
    });
  }

  async updateMembershipStatus(
    actorUserId: string,
    membershipId: string,
    dto: UpdateMembershipStatusDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const membership = await tx.organizationMembership.findUnique({
        where: { id: membershipId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
            },
          },
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });

      if (!membership) {
        throw new NotFoundException('Membership not found.');
      }

      if (membership.userId === actorUserId) {
        throw new ForbiddenException(
          'You cannot change your own clinic membership status.',
        );
      }

      if (membership.status === dto.status) {
        return membership;
      }

      if (
        dto.status === MembershipStatus.ACTIVE &&
        membership.user.status !== AccountStatus.ACTIVE
      ) {
        throw new BadRequestException(
          'A suspended or deactivated user account cannot be reactivated as a clinic member.',
        );
      }

      if (
        membership.role === OrganizationRole.OWNER &&
        membership.status === MembershipStatus.ACTIVE &&
        dto.status === MembershipStatus.SUSPENDED
      ) {
        const activeOwners = await tx.organizationMembership.count({
          where: {
            organizationId: membership.organizationId,
            role: OrganizationRole.OWNER,
            status: MembershipStatus.ACTIVE,
          },
        });

        if (activeOwners <= 1) {
          throw new BadRequestException(
            'The last active clinic owner cannot be suspended. Assign another owner first.',
          );
        }
      }

      const updated = await tx.organizationMembership.update({
        where: { id: membershipId },
        data: { status: dto.status },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
            },
          },
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });

      await tx.auditEvent.create({
        data: {
          actorUserId,
          targetType: 'OrganizationMembership',
          targetId: membershipId,
          eventType: AuditEventType.MEMBERSHIP_STATUS_CHANGED,
          details: {
            organizationId: membership.organizationId,
            userId: membership.userId,
            previous: membership.status,
            current: dto.status,
          },
        },
      });

      return updated;
    });
  }

  async getMemberships(query: MembershipQueryDto) {
    const { page, limit, skip } = this.pagination(query);

    const search = query.search?.trim();

    const where: Prisma.OrganizationMembershipWhereInput = {
      ...(query.organizationId && {
        organizationId: query.organizationId,
      }),
      ...(query.role && { role: query.role }),
      ...(query.status && { status: query.status }),
      ...(search && {
        OR: [
          {
            user: {
              email: {
                contains: search,
                mode: 'insensitive',
              },
            },
          },
          {
            user: {
              displayName: {
                contains: search,
                mode: 'insensitive',
              },
            },
          },
          {
            organization: {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            },
          },
        ],
      }),
    };

    const [items, total] = await Promise.all([
      this.prisma.organizationMembership.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
            },
          },
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      }),
      this.prisma.organizationMembership.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateOrganizationStatus(
    actorUserId: string,
    id: string,
    status: OrganizationStatus,
    ) {
    const organization =
        await this.prisma.organization.findUnique({
        where: { id },
        });

    if (!organization) {
        throw new NotFoundException(
        'Organization not found.',
        );
    }

    if (organization.status === status) {
        return organization;
    }

    const updated =
        await this.prisma.organization.update({
        where: { id },
        data: { status },
        });

    await this.audit.record(
        actorUserId,
        'Organization',
        id,
        AuditEventType.ORGANIZATION_STATUS_CHANGED,
        {
        previous: organization.status,
        current: status,
        },
    );

    return updated;
    }
  
  async getInvitations(query: InvitationQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const search = query.search?.trim();

    const now = new Date();

    const where = {
      ...(query.organizationId && {
        organizationId: query.organizationId,
      }),
      ...(search && {
        email: {
          contains: search,
          mode: 'insensitive' as const,
        },
      }),
      ...(query.status === 'PENDING' && {
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
      }),
      ...(query.status === 'ACCEPTED' && {
        acceptedAt: { not: null },
      }),
      ...(query.status === 'REVOKED' && {
        revokedAt: { not: null },
      }),
      ...(query.status === 'EXPIRED' && {
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { lte: now },
      }),
    };

    const [items, total] = await Promise.all([
      this.prisma.organizationInvitation.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          role: true,
          organizationId: true,
          expiresAt: true,
          acceptedAt: true,
          revokedAt: true,
          createdAt: true,
          organization: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          invitedBy: {
            select: {
              id: true,
              email: true,
              displayName: true,
            },
          },
        },
      }),
      this.prisma.organizationInvitation.count({ where }),
    ]);

    return {
      items: items.map(invitation => ({
        ...invitation,
        status: invitation.acceptedAt
          ? 'ACCEPTED'
          : invitation.revokedAt
            ? 'REVOKED'
            : invitation.expiresAt <= now
              ? 'EXPIRED'
              : 'PENDING',
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
