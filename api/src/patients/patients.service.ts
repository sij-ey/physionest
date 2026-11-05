import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CareRelationshipStatus,
  OrganizationRole,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePatientDto } from './dto/create-patient.dto.js';

const PATIENT_CREATION_ROLES: OrganizationRole[] = [
  OrganizationRole.OWNER,
  OrganizationRole.CLINIC_ADMIN,
  OrganizationRole.PHYSIOTHERAPIST,
];

@Injectable()
export class PatientsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async create(
    organizationId: string,
    userId: string,
    role: OrganizationRole,
    dto: CreatePatientDto,
  ) {
    if (!PATIENT_CREATION_ROLES.includes(role)) {
      throw new ForbiddenException(
        'Your role cannot create patients',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const patient = await tx.patient.create({
        data: {
          organizationId,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          dateOfBirth: dto.dateOfBirth
            ? new Date(dto.dateOfBirth)
            : null,
        },
      });

      if (role === OrganizationRole.PHYSIOTHERAPIST) {
        await tx.careRelationship.create({
          data: {
            organizationId,
            patientId: patient.id,
            therapistUserId: userId,
          },
        });
      }

      return patient;
    });
  }

  async list(
    organizationId: string,
    userId: string,
    role: OrganizationRole,
  ) {
    const where: Prisma.PatientWhereInput = {
      organizationId,
    };

    if (role === OrganizationRole.PHYSIOTHERAPIST) {
      where.careRelationships = {
        some: {
          therapistUserId: userId,
          status: CareRelationshipStatus.ACTIVE,
        },
      };
    } else if (
      role !== OrganizationRole.OWNER &&
      role !== OrganizationRole.CLINIC_ADMIN
    ) {
      throw new ForbiddenException(
        'Your role cannot list these patients',
      );
    }

    return this.prisma.patient.findMany({
      where,
      select: {
        id: true,
        organizationId: true,
        firstName: true,
        lastName: true,
        dateOfBirth: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [
        { lastName: 'asc' },
        { firstName: 'asc' },
      ],
    });
  }

  async listAssignableTherapists(organizationId: string) {
    const memberships =
      await this.prisma.organizationMembership.findMany({
        where: {
          organizationId,
          role: OrganizationRole.PHYSIOTHERAPIST,
          status: 'ACTIVE',
          user: {
            status: 'ACTIVE',
          },
        },
        select: {
          user: {
            select: {
              id: true,
              displayName: true,
              email: true,
            },
          },
        },
        orderBy: {
          user: {
            displayName: 'asc',
          },
        },
      });

    return memberships.map((membership) => membership.user);
  }

  async assignPatient(
    organizationId: string,
    patientId: string,
    actorRole: OrganizationRole,
    dto: { therapistUserId: string },
  ) {
    if (
      actorRole !== OrganizationRole.OWNER &&
      actorRole !== OrganizationRole.CLINIC_ADMIN
    ) {
      throw new ForbiddenException(
        'Only clinic owners and administrators can assign patients',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const patient = await tx.patient.findFirst({
        where: {
          id: patientId,
          organizationId,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      });

      if (!patient) {
        throw new NotFoundException(
          'Patient was not found in this clinic',
        );
      }

      const therapistMembership =
        await tx.organizationMembership.findFirst({
          where: {
            organizationId,
            userId: dto.therapistUserId,
            role: OrganizationRole.PHYSIOTHERAPIST,
            status: 'ACTIVE',
            user: {
              status: 'ACTIVE',
            },
          },
          select: {
            user: {
              select: {
                id: true,
                displayName: true,
                email: true,
              },
            },
          },
        });

      if (!therapistMembership) {
        throw new BadRequestException(
          'The selected user is not an active physiotherapist in this clinic',
        );
      }

      const existingRelationship =
        await tx.careRelationship.findFirst({
          where: {
            organizationId,
            patientId,
            therapistUserId: dto.therapistUserId,
          },
        });

      let relationship;

      if (existingRelationship) {
        if (
          existingRelationship.status ===
          CareRelationshipStatus.ACTIVE
        ) {
          throw new BadRequestException(
            'This patient is already assigned to the selected physiotherapist',
          );
        }

        relationship = await tx.careRelationship.update({
          where: {
            id: existingRelationship.id,
          },
          data: {
            status: CareRelationshipStatus.ACTIVE,
          },
        });
      } else {
        relationship = await tx.careRelationship.create({
          data: {
            organizationId,
            patientId,
            therapistUserId: dto.therapistUserId,
            status: CareRelationshipStatus.ACTIVE,
          },
        });
      }

      return {
        relationship,
        patient,
        therapist: therapistMembership.user,
      };
    });
  }
}
