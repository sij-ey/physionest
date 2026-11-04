
import {
  ForbiddenException,
  Injectable,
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
}
