
import {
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
import { CreateClinicalAssessmentDto } from './dto/create-clinical-assessment.dto.js';
import { UpdateClinicalAssessmentDto } from './dto/update-clinical-assessment.dto.js';

const ASSESSMENT_VIEW_ROLES: OrganizationRole[] = [
  OrganizationRole.OWNER,
  OrganizationRole.CLINIC_ADMIN,
  OrganizationRole.PHYSIOTHERAPIST,
];

@Injectable()
export class ClinicalAssessmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensurePatientAccess(
    organizationId: string,
    patientId: string,
    userId: string,
    role: OrganizationRole,
  ) {
    if (!ASSESSMENT_VIEW_ROLES.includes(role)) {
      throw new ForbiddenException(
        'Your role cannot access clinical assessments',
      );
    }

    const patient = await this.prisma.patient.findFirst({
      where: {
        id: patientId,
        organizationId,
      },
      select: { id: true },
    });

    if (!patient) {
      throw new NotFoundException(
        'Patient was not found in this clinic',
      );
    }

    if (role === OrganizationRole.PHYSIOTHERAPIST) {
      const relationship =
        await this.prisma.careRelationship.findFirst({
          where: {
            organizationId,
            patientId,
            therapistUserId: userId,
            status: CareRelationshipStatus.ACTIVE,
          },
          select: { id: true },
        });

      if (!relationship) {
        throw new ForbiddenException(
          'You are not assigned to this patient',
        );
      }
    }
  }

  async create(
    organizationId: string,
    patientId: string,
    userId: string,
    role: OrganizationRole,
    dto: CreateClinicalAssessmentDto,
  ) {
    if (role !== OrganizationRole.PHYSIOTHERAPIST) {
      throw new ForbiddenException(
        'Only assigned physiotherapists can create clinical assessments',
      );
    }

    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    return this.prisma.clinicalAssessment.create({
      data: {
        organizationId,
        patientId,
        therapistUserId: userId,
        assessmentType: dto.assessmentType,
        assessedAt: dto.assessedAt
          ? new Date(dto.assessedAt)
          : undefined,
        subjectiveNotes: dto.subjectiveNotes,
        objectiveNotes: dto.objectiveNotes,
        painScore: dto.painScore,
        painLocation: dto.painLocation,
        painDescription: dto.painDescription,
        functionalLimitations: dto.functionalLimitations,
        clinicalImpression: dto.clinicalImpression,
        treatmentRecommendations:
          dto.treatmentRecommendations,
        measurements: dto.measurements
          ? {
              create: dto.measurements,
            }
          : undefined,
      },
      include: {
        measurements: true,
        therapist: {
          select: {
            id: true,
            displayName: true,
          },
        },
      },
    });
  }

  async list(
    organizationId: string,
    patientId: string,
    userId: string,
    role: OrganizationRole,
  ) {
    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    return this.prisma.clinicalAssessment.findMany({
      where: {
        organizationId,
        patientId,
      },
      include: {
        measurements: true,
        therapist: {
          select: {
            id: true,
            displayName: true,
          },
        },
      },
      orderBy: {
        assessedAt: 'desc',
      },
    });
  }

  async getOne(
    organizationId: string,
    patientId: string,
    assessmentId: string,
    userId: string,
    role: OrganizationRole,
  ) {
    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    const assessment =
      await this.prisma.clinicalAssessment.findFirst({
        where: {
          id: assessmentId,
          organizationId,
          patientId,
        },
        include: {
          measurements: true,
          therapist: {
            select: {
              id: true,
              displayName: true,
            },
          },
        },
      });

    if (!assessment) {
      throw new NotFoundException(
        'Clinical assessment was not found',
      );
    }

    return assessment;
  }

  async update(
    organizationId: string,
    patientId: string,
    assessmentId: string,
    userId: string,
    role: OrganizationRole,
    dto: UpdateClinicalAssessmentDto,
  ) {
    if (role !== OrganizationRole.PHYSIOTHERAPIST) {
      throw new ForbiddenException(
        'Only physiotherapists can update clinical assessments',
      );
    }

    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    const existing =
      await this.prisma.clinicalAssessment.findFirst({
        where: {
          id: assessmentId,
          organizationId,
          patientId,
        },
        select: {
          id: true,
          therapistUserId: true,
        },
      });

    if (!existing) {
      throw new NotFoundException(
        'Clinical assessment was not found',
      );
    }

    if (existing.therapistUserId !== userId) {
      throw new ForbiddenException(
        'You can only update assessments you created',
      );
    }

    const {
      measurements,
      assessedAt,
      ...assessmentFields
    } = dto;

    const data: Prisma.ClinicalAssessmentUpdateInput = {
      ...assessmentFields,
      ...(assessedAt !== undefined
        ? { assessedAt: new Date(assessedAt) }
        : {}),
      ...(measurements !== undefined
        ? {
            measurements: {
              deleteMany: {},
              ...(measurements.length > 0
                ? { create: measurements }
                : {}),
            },
          }
        : {}),
    };

    return this.prisma.clinicalAssessment.update({
      where: {
        id: existing.id,
      },
      data,
      include: {
        measurements: true,
        therapist: {
          select: {
            id: true,
            displayName: true,
          },
        },
      },
    });
  }
}
