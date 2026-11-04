
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrganizationRole, MembershipStatus } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateInvitationDto } from './dto/create-invitation.dto.js';

const INVITABLE_ROLES: OrganizationRole[] = [
  OrganizationRole.CLINIC_ADMIN,
  OrganizationRole.PHYSIOTHERAPIST,
  OrganizationRole.ASSISTANT,
];

@Injectable()
export class OrganizationInvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async create(
    organizationId: string,
    inviterUserId: string,
    dto: CreateInvitationDto,
  ) {
    const email = dto.email.trim().toLowerCase();

    if (!INVITABLE_ROLES.includes(dto.role as OrganizationRole)) {
      throw new BadRequestException('This role cannot be invited.');
    }

    const inviterMembership =
      await this.prisma.organizationMembership.findFirst({
        where: {
          organizationId,
          userId: inviterUserId,
          status: MembershipStatus.ACTIVE,
          role: {
            in: [OrganizationRole.OWNER, OrganizationRole.CLINIC_ADMIN],
          },
        },
        select: { id: true },
      });

    if (!inviterMembership) {
      throw new ForbiddenException(
        'Only clinic owners and clinic administrators can invite staff.',
      );
    }

    const existingMembership =
      await this.prisma.organizationMembership.findFirst({
        where: {
          organizationId,
          status: MembershipStatus.ACTIVE,
          user: { email },
        },
        select: { id: true },
      });

    if (existingMembership) {
      throw new ConflictException(
        'This person is already an active member of the clinic.',
      );
    }

    const existingInvitation =
      await this.prisma.organizationInvitation.findFirst({
        where: {
          organizationId,
          email,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });

    if (existingInvitation) {
      throw new ConflictException(
        'An active invitation already exists for this email.',
      );
    }

    const token = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const invitation = await this.prisma.organizationInvitation.create({
      data: {
        organizationId,
        email,
        role: dto.role as OrganizationRole,
        tokenHash,
        expiresAt,
        invitedByUserId: inviterUserId,
      },
      select: {
        id: true,
        email: true,
        role: true,
        expiresAt: true,
        organization: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    const result: Record<string, unknown> = {
      message: 'Invitation created.',
      invitation,
    };

    // For local testing only. Configure email delivery before production.
    if (this.config.get<string>('NODE_ENV') !== 'production') {
      result.invitationToken = token;
    }

    return result;
  }

  async accept(token: string, userId: string, userEmail: string) {
    if (!userEmail) {
      throw new ForbiddenException(
        'Your authenticated account must have a verified email address.',
      );
    }

    const tokenHash = this.hashToken(token);
    const now = new Date();
    const normalizedEmail = userEmail.trim().toLowerCase();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const invitation =
          await tx.organizationInvitation.findUnique({
            where: { tokenHash },
          });

        if (!invitation) {
          throw new NotFoundException('Invitation not found or invalid.');
        }

        if (invitation.email !== normalizedEmail) {
          throw new ForbiddenException(
            'This invitation belongs to a different email address.',
          );
        }

        if (
          invitation.acceptedAt ||
          invitation.revokedAt ||
          invitation.expiresAt <= now
        ) {
          throw new BadRequestException(
            'This invitation has expired or is no longer available.',
          );
        }

        const existingMembership =
          await tx.organizationMembership.findUnique({
            where: {
              userId_organizationId: {
                userId,
                organizationId: invitation.organizationId,
              },
            },
          });

        if (existingMembership) {
          throw new ConflictException(
            'You already have a membership record for this clinic.',
          );
        }

        // Claim the invitation once. A concurrent acceptance cannot claim it
        // after this conditional update succeeds.
        const claimed = await tx.organizationInvitation.updateMany({
          where: {
            id: invitation.id,
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { gt: now },
          },
          data: { acceptedAt: now },
        });

        if (claimed.count !== 1) {
          throw new ConflictException(
            'This invitation has already been used or is no longer available.',
          );
        }

        const membership = await tx.organizationMembership.create({
          data: {
            userId,
            organizationId: invitation.organizationId,
            role: invitation.role,
            status: MembershipStatus.ACTIVE,
          },
          select: {
            id: true,
            role: true,
            status: true,
            organization: {
              select: { id: true, name: true, slug: true },
            },
          },
        });

        return {
          message: 'Invitation accepted successfully.',
          membership,
        };
      });
    } catch (error) {
      // Let NestJS preserve deliberate HTTP exceptions.
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      throw error;
    }
  }
}
