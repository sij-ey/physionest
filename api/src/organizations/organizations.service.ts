
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrganizationRole, MembershipStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';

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
