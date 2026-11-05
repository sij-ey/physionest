import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  CareRelationshipStatus,
  OrganizationRole,
  TreatmentGoalStatus,
  TreatmentPlanStatus,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateTreatmentPlanDto } from './dto/create-treatment-plan.dto.js';
import { UpdateTreatmentPlanDto } from './dto/update-treatment-plan.dto.js';
import { UpdateTreatmentGoalDto } from './dto/update-treatment-goal.dto.js';
import { CreateTreatmentReviewDto } from './dto/create-treatment-review.dto.js';
import { UpdateTreatmentPlanStatusDto } from './dto/update-treatment-plan-status.dto.js';

const PLAN_VIEW_ROLES: OrganizationRole[] = [
  OrganizationRole.OWNER,
  OrganizationRole.CLINIC_ADMIN,
  OrganizationRole.PHYSIOTHERAPIST,
];

const PLAN_INCLUDE = {
  goals: {
    orderBy: {
      sortOrder: 'asc' as const,
    },
  },
  interventions: {
    orderBy: {
      sortOrder: 'asc' as const,
    },
  },
  reviews: {
    orderBy: {
      reviewedAt: 'desc' as const,
    },
    include: {
      reviewedBy: {
        select: {
          id: true,
          displayName: true,
        },
      },
    },
  },
  createdBy: {
    select: {
      id: true,
      displayName: true,
    },
  },
  clinicalAssessment: {
    select: {
      id: true,
      assessmentType: true,
      assessedAt: true,
    },
  },
} satisfies Prisma.TreatmentPlanInclude;

@Injectable()
export class TreatmentPlansService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensurePatientAccess(
    organizationId: string,
    patientId: string,
    userId: string,
    role: OrganizationRole,
  ) {
    if (!PLAN_VIEW_ROLES.includes(role)) {
      throw new ForbiddenException(
        'Your role cannot access treatment plans',
      );
    }

    const patient = await this.prisma.patient.findFirst({
      where: {
        id: patientId,
        organizationId,
      },
      select: {
        id: true,
      },
    });

    if (!patient) {
      throw new NotFoundException(
        'Patient was not found in this clinic',
      );
    }

    if (role === OrganizationRole.PHYSIOTHERAPIST) {
      await this.ensureActiveAssignment(
        organizationId,
        patientId,
        userId,
      );
    }
  }

  private async ensureActiveAssignment(
    organizationId: string,
    patientId: string,
    userId: string,
  ) {
    const relationship =
      await this.prisma.careRelationship.findFirst({
        where: {
          organizationId,
          patientId,
          therapistUserId: userId,
          status: CareRelationshipStatus.ACTIVE,
        },
        select: {
          id: true,
        },
      });

    if (!relationship) {
      throw new ForbiddenException(
        'You are not assigned to this patient',
      );
    }
  }

  private async getPlan(
    organizationId: string,
    patientId: string,
    planId: string,
  ) {
    const plan = await this.prisma.treatmentPlan.findFirst({
      where: {
        id: planId,
        organizationId,
        patientId,
      },
      include: PLAN_INCLUDE,
    });

    if (!plan) {
      throw new NotFoundException(
        'Treatment plan was not found',
      );
    }

    return plan;
  }

  private assertPhysiotherapist(role: OrganizationRole) {
    if (role !== OrganizationRole.PHYSIOTHERAPIST) {
      throw new ForbiddenException(
        'Only physiotherapists can perform this operation',
      );
    }
  }

  private assertPlanCreator(
    createdByUserId: string,
    userId: string,
  ) {
    if (createdByUserId !== userId) {
      throw new ForbiddenException(
        'You can only modify treatment plans you created',
      );
    }
  }

  async create(
    organizationId: string,
    patientId: string,
    userId: string,
    role: OrganizationRole,
    dto: CreateTreatmentPlanDto,
  ) {
    this.assertPhysiotherapist(role);

    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    if (
      dto.startDate &&
      dto.targetEndDate &&
      new Date(dto.targetEndDate) < new Date(dto.startDate)
    ) {
      throw new BadRequestException(
        'Target end date cannot be before the start date',
      );
    }

    if (
      dto.clinicalAssessmentId
    ) {
      const assessment =
        await this.prisma.clinicalAssessment.findFirst({
          where: {
            id: dto.clinicalAssessmentId,
            organizationId,
            patientId,
          },
          select: {
            id: true,
          },
        });

      if (!assessment) {
        throw new BadRequestException(
          'The selected clinical assessment does not belong to this patient',
        );
      }
    }

    return this.prisma.treatmentPlan.create({
      data: {
        organizationId,
        patientId,
        createdByUserId: userId,
        title: dto.title,
        diagnosis: dto.diagnosis,
        description: dto.description,
        clinicalNotes: dto.clinicalNotes,
        clinicalAssessmentId: dto.clinicalAssessmentId,
        startDate: dto.startDate
          ? new Date(dto.startDate)
          : undefined,
        targetEndDate: dto.targetEndDate
          ? new Date(dto.targetEndDate)
          : undefined,
        nextReviewDate: dto.nextReviewDate
          ? new Date(dto.nextReviewDate)
          : undefined,
        frequencyPerWeek: dto.frequencyPerWeek,
        goals: {
          create: (dto.goals ?? []).map((goal) => ({
            description: goal.description,
            targetOutcome: goal.targetOutcome,
            targetDate: goal.targetDate
              ? new Date(goal.targetDate)
              : undefined,
            sortOrder: goal.sortOrder,
          })),
        },
        interventions: {
          create: (dto.interventions ?? []).map(
            (intervention) => ({
              interventionType:
                intervention.interventionType,
              description: intervention.description,
              dosage: intervention.dosage,
              frequency: intervention.frequency,
              durationMinutes:
                intervention.durationMinutes,
              notes: intervention.notes,
              sortOrder: intervention.sortOrder,
            }),
          ),
        },
      },
      include: PLAN_INCLUDE,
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

    return this.prisma.treatmentPlan.findMany({
      where: {
        organizationId,
        patientId,
      },
      include: PLAN_INCLUDE,
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getOne(
    organizationId: string,
    patientId: string,
    planId: string,
    userId: string,
    role: OrganizationRole,
  ) {
    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    return this.getPlan(
      organizationId,
      patientId,
      planId,
    );
  }

  async update(
    organizationId: string,
    patientId: string,
    planId: string,
    userId: string,
    role: OrganizationRole,
    dto: UpdateTreatmentPlanDto,
  ) {
    this.assertPhysiotherapist(role);

    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    const existing = await this.getPlan(
      organizationId,
      patientId,
      planId,
    );

    this.assertPlanCreator(
      existing.createdByUserId,
      userId,
    );

    if (
      existing.status === TreatmentPlanStatus.COMPLETED ||
      existing.status === TreatmentPlanStatus.DISCONTINUED
    ) {
      throw new BadRequestException(
        'Completed or discontinued plans cannot be edited',
      );
    }

    const startDate =
      dto.startDate !== undefined
        ? new Date(dto.startDate)
        : existing.startDate;

    const targetEndDate =
      dto.targetEndDate !== undefined
        ? new Date(dto.targetEndDate)
        : existing.targetEndDate;

    if (
      startDate &&
      targetEndDate &&
      targetEndDate < startDate
    ) {
      throw new BadRequestException(
        'Target end date cannot be before the start date',
      );
    }

    if (dto.clinicalAssessmentId) {
      const assessment =
        await this.prisma.clinicalAssessment.findFirst({
          where: {
            id: dto.clinicalAssessmentId,
            organizationId,
            patientId,
          },
          select: {
            id: true,
          },
        });

      if (!assessment) {
        throw new BadRequestException(
          'The selected clinical assessment does not belong to this patient',
        );
      }
    }

    const {
    goals,
    interventions,
    startDate: dtoStartDate,
    targetEndDate: dtoTargetEndDate,
    nextReviewDate: dtoNextReviewDate,
    clinicalAssessmentId,
    ...fields
    } = dto;

    const data: Prisma.TreatmentPlanUpdateInput = {
    ...fields,

    ...(dtoStartDate !== undefined
        ? { startDate: new Date(dtoStartDate) }
        : {}),

    ...(dtoTargetEndDate !== undefined
        ? { targetEndDate: new Date(dtoTargetEndDate) }
        : {}),

    ...(dtoNextReviewDate !== undefined
        ? { nextReviewDate: new Date(dtoNextReviewDate) }
        : {}),

    ...(clinicalAssessmentId !== undefined
        ? {
            clinicalAssessment: {
            connect: { id: clinicalAssessmentId },
            },
        }
        : {}),

    ...(goals !== undefined
        ? {
            goals: {
            deleteMany: {},
            create: goals.map((goal) => ({
                description: goal.description,
                targetOutcome: goal.targetOutcome,
                targetDate: goal.targetDate
                ? new Date(goal.targetDate)
                : undefined,
                sortOrder: goal.sortOrder,
            })),
            },
        }
        : {}),

    ...(interventions !== undefined
        ? {
            interventions: {
            deleteMany: {},
            create: interventions.map((item) => ({
                interventionType: item.interventionType,
                description: item.description,
                dosage: item.dosage,
                frequency: item.frequency,
                durationMinutes: item.durationMinutes,
                notes: item.notes,
                sortOrder: item.sortOrder,
            })),
            },
        }
        : {}),
    };

    return this.prisma.treatmentPlan.update({
      where: {
        id: existing.id,
      },
      data,
      include: PLAN_INCLUDE,
    });
  }

  async updateGoal(
    organizationId: string,
    patientId: string,
    planId: string,
    goalId: string,
    userId: string,
    role: OrganizationRole,
    dto: UpdateTreatmentGoalDto,
  ) {
    this.assertPhysiotherapist(role);

    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    const plan = await this.getPlan(
      organizationId,
      patientId,
      planId,
    );

    this.assertPlanCreator(plan.createdByUserId, userId);

    if (
      plan.status === TreatmentPlanStatus.COMPLETED ||
      plan.status === TreatmentPlanStatus.DISCONTINUED
    ) {
      throw new BadRequestException(
        'Goals cannot be changed on a completed or discontinued plan',
      );
    }

    const goal = await this.prisma.treatmentGoal.findFirst({
      where: {
        id: goalId,
        treatmentPlanId: planId,
      },
    });

    if (!goal) {
      throw new NotFoundException(
        'Treatment goal was not found',
      );
    }

    const data: Prisma.TreatmentGoalUpdateInput = {
      ...dto,
      ...(dto.targetDate !== undefined
        ? { targetDate: new Date(dto.targetDate) }
        : {}),
      ...(dto.achievedAt !== undefined
        ? { achievedAt: new Date(dto.achievedAt) }
        : {}),
    };

    if (dto.status === TreatmentGoalStatus.ACHIEVED) {
      data.achievedAt = dto.achievedAt
        ? new Date(dto.achievedAt)
        : new Date();
    }

    if (
      dto.status &&
      dto.status !== TreatmentGoalStatus.ACHIEVED
    ) {
      data.achievedAt = null;
    }

    return this.prisma.treatmentGoal.update({
      where: {
        id: goal.id,
      },
      data,
    });
  }

  async addReview(
    organizationId: string,
    patientId: string,
    planId: string,
    userId: string,
    role: OrganizationRole,
    dto: CreateTreatmentReviewDto,
  ) {
    this.assertPhysiotherapist(role);

    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    const plan = await this.getPlan(
      organizationId,
      patientId,
      planId,
    );

    if (
      plan.status === TreatmentPlanStatus.COMPLETED ||
      plan.status === TreatmentPlanStatus.DISCONTINUED
    ) {
      throw new BadRequestException(
        'Reviews cannot be added to a completed or discontinued plan',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const review = await tx.treatmentPlanReview.create({
        data: {
          treatmentPlanId: planId,
          reviewedByUserId: userId,
          outcome: dto.outcome,
          progressSummary: dto.progressSummary,
          recommendations: dto.recommendations,
          nextReviewDate: dto.nextReviewDate
            ? new Date(dto.nextReviewDate)
            : undefined,
        },
        include: {
          reviewedBy: {
            select: {
              id: true,
              displayName: true,
            },
          },
        },
      });

      if (dto.nextReviewDate) {
        await tx.treatmentPlan.update({
          where: {
            id: planId,
          },
          data: {
            nextReviewDate: new Date(dto.nextReviewDate),
          },
        });
      }

      return review;
    });
  }

  async updateStatus(
    organizationId: string,
    patientId: string,
    planId: string,
    userId: string,
    role: OrganizationRole,
    dto: UpdateTreatmentPlanStatusDto,
  ) {
    this.assertPhysiotherapist(role);

    await this.ensurePatientAccess(
      organizationId,
      patientId,
      userId,
      role,
    );

    const plan = await this.getPlan(
      organizationId,
      patientId,
      planId,
    );

    this.assertPlanCreator(plan.createdByUserId, userId);

    const allowedTransitions: Record<
      TreatmentPlanStatus,
      TreatmentPlanStatus[]
    > = {
      DRAFT: [TreatmentPlanStatus.ACTIVE],
      ACTIVE: [
        TreatmentPlanStatus.ON_HOLD,
        TreatmentPlanStatus.COMPLETED,
        TreatmentPlanStatus.DISCONTINUED,
      ],
      ON_HOLD: [
        TreatmentPlanStatus.ACTIVE,
        TreatmentPlanStatus.COMPLETED,
        TreatmentPlanStatus.DISCONTINUED,
      ],
      COMPLETED: [],
      DISCONTINUED: [],
    };

    if (
      !allowedTransitions[plan.status].includes(dto.status)
    ) {
      throw new BadRequestException(
        `Cannot change treatment plan status from ${plan.status} to ${dto.status}`,
      );
    }

    if (dto.status === TreatmentPlanStatus.ACTIVE) {
      if (plan.goals.length === 0) {
        throw new BadRequestException(
          'Add at least one treatment goal before activating the plan',
        );
      }

      if (plan.interventions.length === 0) {
        throw new BadRequestException(
          'Add at least one treatment intervention before activating the plan',
        );
      }
    }

    return this.prisma.treatmentPlan.update({
      where: {
        id: planId,
      },
      data: {
        status: dto.status,
      },
      include: PLAN_INCLUDE,
    });
  }
}