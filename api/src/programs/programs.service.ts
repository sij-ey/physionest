import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentStatus,
  CareRelationshipStatus,
  OrganizationRole,
  Prisma,
  ProgramStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProgramDto } from './dto/create-program.dto.js';
import { AssignProgramDto } from './dto/assign-program.dto.js';
import { RecordCompletionDto } from './dto/record-completion.dto.js';

const CLINICAL_ROLES: OrganizationRole[] = [
  OrganizationRole.OWNER,
  OrganizationRole.CLINIC_ADMIN,
  OrganizationRole.PHYSIOTHERAPIST,
];

@Injectable()
export class ProgramsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    organizationId: string,
    role: OrganizationRole,
  ) {
    this.assertRole(role, CLINICAL_ROLES);

    return this.prisma.exerciseProgram.findMany({
      where: {
        organizationId,
        status: ProgramStatus.ACTIVE,
      },
      orderBy: {
        updatedAt: 'desc',
      },
      include: {
        createdBy: {
          select: {
            id: true,
            displayName: true,
          },
        },
        versions: {
          orderBy: {
            version: 'desc',
          },
          take: 1,
          select: {
            id: true,
            version: true,
            publishedAt: true,
            _count: {
              select: {
                items: true,
              },
            },
          },
        },
      },
    });
  }

  async get(
    organizationId: string,
    programId: string,
    role: OrganizationRole,
  ) {
    this.assertRole(role, CLINICAL_ROLES);

    const program = await this.prisma.exerciseProgram.findFirst({
      where: {
        id: programId,
        organizationId,
        status: ProgramStatus.ACTIVE,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            displayName: true,
          },
        },
        versions: {
          orderBy: {
            version: 'desc',
          },
          include: {
            items: {
              orderBy: {
                sortOrder: 'asc',
              },
            },
          },
        },
      },
    });

    if (!program) {
      throw new NotFoundException('Program not found');
    }

    return program;
  }
  
  async create(
    organizationId: string,
    userId: string,
    role: OrganizationRole,
    dto: CreateProgramDto,
  ) {
    this.assertRole(role, CLINICAL_ROLES);

    if (role === OrganizationRole.PHYSIOTHERAPIST) {
      // Creating a program is allowed, but assignment still requires
      // a valid care relationship with the target patient.
    }

    const exerciseIds = [
      ...new Set(
        dto.items
          .map((item) => item.exerciseId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    if (exerciseIds.length) {
      const exercises = await this.prisma.exercise.findMany({
        where: {
          id: { in: exerciseIds },
          organizationId,
          status: 'ACTIVE',
        },
        select: { id: true },
      });

      if (exercises.length !== exerciseIds.length) {
        throw new BadRequestException(
          'One or more exercises are invalid or do not belong to this organization',
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const program = await tx.exerciseProgram.create({
        data: {
          organizationId,
          createdByUserId: userId,
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
        },
      });

      const version = await tx.programVersion.create({
        data: {
          programId: program.id,
          version: 1,
        },
      });

      await tx.programItem.createMany({
        data: dto.items.map((item, index) => ({
          programVersionId: version.id,
          exerciseId: item.exerciseId || null,
          exerciseTitle: item.exerciseTitle.trim(),
          exerciseInstructions: item.exerciseInstructions.trim(),
          sets: item.sets,
          repetitions: item.repetitions,
          holdSeconds: item.holdSeconds,
          frequency: item.frequency?.trim(),
          notes: item.notes?.trim(),
          sortOrder: item.sortOrder ?? index,
        })),
      });

      return tx.exerciseProgram.findUniqueOrThrow({
        where: { id: program.id },
        include: {
          versions: {
            where: { id: version.id },
            include: {
              items: { orderBy: { sortOrder: 'asc' } },
            },
          },
        },
      });
    });
  }

  async publish(
    organizationId: string,
    programId: string,
    userId: string,
    role: OrganizationRole,
  ) {
    this.assertRole(role, CLINICAL_ROLES);

    return this.prisma.$transaction(async (tx) => {
      const program = await tx.exerciseProgram.findFirst({
        where: {
          id: programId,
          organizationId,
          status: ProgramStatus.ACTIVE,
        },
        include: {
          versions: {
            orderBy: { version: 'desc' },
            take: 1,
            include: { items: true },
          },
        },
      });

      if (!program || !program.versions.length) {
        throw new NotFoundException('Program not found');
      }

      if (
        role === OrganizationRole.PHYSIOTHERAPIST &&
        program.createdByUserId !== userId
      ) {
        throw new ForbiddenException(
          'You can only publish programs you created',
        );
      }

      const version = program.versions[0];

      if (version.publishedAt) {
        throw new ConflictException(
          'This version has already been published',
        );
      }

      if (!version.items.length) {
        throw new BadRequestException(
          'A program must contain at least one exercise',
        );
      }

      const publishedAt = new Date();

      await tx.programVersion.update({
        where: { id: version.id },
        data: { publishedAt },
      });

      return {
        programId: program.id,
        versionId: version.id,
        version: version.version,
        publishedAt,
      };
    });
  }

  async assign(
    organizationId: string,
    programId: string,
    patientId: string,
    userId: string,
    role: OrganizationRole,
    dto: AssignProgramDto,
  ) {
    this.assertRole(role, CLINICAL_ROLES);

    const startDate = new Date(`${dto.startDate.slice(0, 10)}T00:00:00.000Z`);
    const endDate = dto.endDate
      ? new Date(`${dto.endDate.slice(0, 10)}T00:00:00.000Z`)
      : null;

    if (Number.isNaN(startDate.getTime()) ||
        (endDate && Number.isNaN(endDate.getTime()))) {
      throw new BadRequestException('Invalid assignment date');
    }

    if (endDate && endDate < startDate) {
      throw new BadRequestException(
        'End date cannot be earlier than start date',
      );
    }

    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, organizationId },
      select: { id: true },
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    if (role === OrganizationRole.PHYSIOTHERAPIST) {
      const relationship = await this.prisma.careRelationship.findFirst({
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

    const version = await this.prisma.programVersion.findFirst({
      where: {
        programId,
        publishedAt: { not: null },
        program: {
          organizationId,
          status: ProgramStatus.ACTIVE,
        },
      },
      orderBy: { version: 'desc' },
      select: { id: true },
    });

    if (!version) {
      throw new BadRequestException(
        'The program has no published version',
      );
    }

    return this.prisma.programAssignment.create({
      data: {
        organizationId,
        patientId,
        programId,
        programVersionId: version.id,
        assignedByUserId: userId,
        startDate,
        endDate,
      },
      include: {
        program: { select: { id: true, title: true } },
        programVersion: {
          include: {
            items: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    });
  }

  async listPatientAssignments(
    organizationId: string,
    patientId: string,
    role: OrganizationRole,
    userId: string,
  ) {
    this.assertRole(role, CLINICAL_ROLES);

    if (role === OrganizationRole.PHYSIOTHERAPIST) {
      const relationship = await this.prisma.careRelationship.findFirst({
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

    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, organizationId },
      select: { id: true },
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    return this.prisma.programAssignment.findMany({
      where: { organizationId, patientId },
      include: {
        program: { select: { id: true, title: true } },
        programVersion: {
          include: {
            items: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listMyAssignments(userId: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!patient) {
      return [];
    }

    return this.prisma.programAssignment.findMany({
      where: {
        patientId: patient.id,
        status: AssignmentStatus.ACTIVE,
      },
      include: {
        program: { select: { title: true } },
        programVersion: {
          include: {
            items: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async recordCompletion(
    userId: string,
    assignmentId: string,
    dto: RecordCompletionDto,
  ) {
    const patient = await this.prisma.patient.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!patient) {
      throw new ForbiddenException(
        'Your account is not linked to a patient profile',
      );
    }

    const assignment = await this.prisma.programAssignment.findFirst({
      where: {
        id: assignmentId,
        patientId: patient.id,
        status: AssignmentStatus.ACTIVE,
        startDate: { lte: new Date() },
        OR: [
          { endDate: null },
          { endDate: { gte: new Date() } },
        ],
      },
      select: {
        id: true,
        programVersionId: true,
      },
    });

    if (!assignment) {
      throw new NotFoundException('Active assignment not found');
    }

    const item = await this.prisma.programItem.findFirst({
      where: {
        id: dto.programItemId,
        programVersionId: assignment.programVersionId,
      },
      select: { id: true },
    });

    if (!item) {
      throw new BadRequestException(
        'The exercise does not belong to this assignment',
      );
    }

    return this.prisma.completionRecord.create({
      data: {
        assignmentId: assignment.id,
        programItemId: item.id,
        status: dto.status,
        feedback: dto.feedback?.trim() || null,
      },
    });
  }

  async saveDraft(
    organizationId: string,
    programId: string,
    userId: string,
    role: OrganizationRole,
    dto: CreateProgramDto,
  ) {
    this.assertRole(role, CLINICAL_ROLES);

    return this.prisma.$transaction(async (tx) => {
      const program = await tx.exerciseProgram.findFirst({
        where: {
          id: programId,
          organizationId,
          status: ProgramStatus.ACTIVE,
        },
        include: {
          versions: {
            orderBy: { version: 'desc' },
            take: 1,
          },
        },
      });

      if (!program || !program.versions.length) {
        throw new NotFoundException('Program not found');
      }

      // Physiotherapists can only edit programs they created.
      // Owners and clinic administrators can manage programs
      // across their organization.
      if (
        role === OrganizationRole.PHYSIOTHERAPIST &&
        program.createdByUserId !== userId
      ) {
        throw new ForbiddenException(
          'You can only edit programs you created',
        );
      }

      const exerciseIds = [
        ...new Set(
          dto.items
            .map((item) => item.exerciseId)
            .filter((id): id is string => Boolean(id)),
        ),
      ];

      if (exerciseIds.length) {
        const exercises = await tx.exercise.findMany({
          where: {
            id: { in: exerciseIds },
            organizationId,
            status: 'ACTIVE',
          },
          select: { id: true },
        });

        if (exercises.length !== exerciseIds.length) {
          throw new BadRequestException(
            'One or more exercises do not belong to this organization or are inactive',
          );
        }
      }

      const latest = program.versions[0];
      let targetVersionId = latest.id;

      if (latest.publishedAt) {
        const nextVersion = await tx.programVersion.create({
          data: {
            programId,
            version: latest.version + 1,
          },
        });

        targetVersionId = nextVersion.id;
      }

      await tx.exerciseProgram.update({
        where: { id: programId },
        data: {
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
        },
      });

      // Only the unpublished draft version is modified.
      // Previously published versions remain unchanged.
      await tx.programItem.deleteMany({
        where: { programVersionId: targetVersionId },
      });

      await tx.programItem.createMany({
        data: dto.items.map((item, index) => ({
          programVersionId: targetVersionId,
          exerciseId: item.exerciseId || null,
          exerciseTitle: item.exerciseTitle.trim(),
          exerciseInstructions: item.exerciseInstructions.trim(),
          sets: item.sets,
          repetitions: item.repetitions,
          holdSeconds: item.holdSeconds,
          frequency: item.frequency?.trim(),
          notes: item.notes?.trim(),
          sortOrder: item.sortOrder ?? index,
        })),
      });

      return tx.exerciseProgram.findFirstOrThrow({
        where: {
          id: programId,
          organizationId,
        },
        include: {
          versions: {
            where: { id: targetVersionId },
            include: {
              items: {
                orderBy: { sortOrder: 'asc' },
              },
            },
          },
        },
      });
    });
  }
  private assertRole(
    role: OrganizationRole,
    allowedRoles: OrganizationRole[],
  ) {
    if (!allowedRoles.includes(role)) {
      throw new ForbiddenException(
        'Your organization role does not permit this action',
      );
    }
  }
}