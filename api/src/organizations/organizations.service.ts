import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  AccountStatus,
  AuditEventType,
  MembershipStatus,
  OrganizationRole,
  OrganizationStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { AssignExistingMemberDto } from './dto/assign-existing-member.dto.js';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    userId: string,
    dto: CreateOrganizationDto,
  ) {
    const slug = dto.slug.trim().toLowerCase();
    const name = dto.name.trim();

    const existing = await this.prisma.organization.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'This organization slug is already in use.',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const organization = await tx.organization.create({
          data: { name, slug },
        });

        const membership =
          await tx.organizationMembership.create({
            data: {
              userId,
              organizationId: organization.id,
              role: OrganizationRole.OWNER,
              status: MembershipStatus.ACTIVE,
            },
            select: {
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
            },
          });

        return {
          message: 'Organization created successfully.',
          membership,
        };
      });
    } catch (error) {
      // The unique database constraint is the final protection
      // against two concurrent requests using the same slug.
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This organization slug is already in use.',
        );
      }

      throw error;
    }
  }

    async assignExistingMember(
      actorUserId: string,
      organizationId: string,
      dto: AssignExistingMemberDto,
    ) {
      const email = dto.email.trim().toLowerCase();
      const role = dto.role;

      return this.prisma.$transaction(async (tx) => {
        // Confirm the requesting user has an active membership.
        const actorMembership =
          await tx.organizationMembership.findUnique({
            where: {
              userId_organizationId: {
                userId: actorUserId,
                organizationId,
              },
            },
            select: {
              role: true,
              status: true,
            },
          });

        if (
          !actorMembership ||
          actorMembership.status !== MembershipStatus.ACTIVE
        ) {
          throw new ForbiddenException(
            'You do not have active membership in this organization.',
          );
        }

        // Only owners and clinic administrators can add members.
        if (
          actorMembership.role !== OrganizationRole.OWNER &&
          actorMembership.role !== OrganizationRole.CLINIC_ADMIN
        ) {
          throw new ForbiddenException(
            'Only clinic owners and clinic administrators can add members.',
          );
        }

        // Clinic administrators have a restricted set of assignable roles.
        if (
          actorMembership.role === OrganizationRole.CLINIC_ADMIN &&
          role !== OrganizationRole.PHYSIOTHERAPIST &&
          role !== OrganizationRole.ASSISTANT &&
          role !== OrganizationRole.PATIENT
        ) {
          throw new ForbiddenException(
            'Clinic administrators can only assign PHYSIOTHERAPIST, ASSISTANT, or PATIENT roles.',
          );
        }

        // Owners may assign clinic roles, but not another OWNER.
        if (role === OrganizationRole.OWNER) {
          throw new ForbiddenException(
            'The OWNER role cannot be assigned through this endpoint.',
          );
        }

        // Confirm the organization exists and is active.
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

        // Find an existing registered application user.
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
            select: {
              id: true,
              role: true,
              status: true,
            },
          });

        if (existingMembership) {
          throw new ConflictException(
            `This user already has a ${existingMembership.status.toLowerCase()} membership in this organization. Review the existing membership instead of creating another one.`,
          );
        }

        // Create the clinic membership.
        const membership =
          await tx.organizationMembership.create({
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
                  platformRole: true,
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

        // Record the action in the audit log.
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
              source: 'CLINIC_ADMINISTRATION',
            },
          },
        });

        return {
          message: 'User successfully added to the organization.',
          membership,
        };
      });
    }

  async getForMember(
    organizationId: string,
    userId: string,
  ) {
    const membership =
      await this.prisma.organizationMembership.findFirst({
        where: {
          organizationId,
          userId,
          status: MembershipStatus.ACTIVE,
        },
        select: {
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
        },
      });

    if (!membership) {
      throw new NotFoundException(
        'Organization not found.',
      );
    }

    return membership;
  }
}
