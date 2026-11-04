import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ExerciseStatus,
  OrganizationRole,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateExerciseDto } from './dto/create-exercise.dto.js';
import { UpdateExerciseDto } from './dto/update-exercise.dto.js';

const EDIT_ROLES: OrganizationRole[] = [
  OrganizationRole.OWNER,
  OrganizationRole.CLINIC_ADMIN,
  OrganizationRole.PHYSIOTHERAPIST,
];

const READ_ROLES: OrganizationRole[] = [
  ...EDIT_ROLES,
  OrganizationRole.ASSISTANT,
];

@Injectable()
export class ExercisesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    organizationId: string,
    role: OrganizationRole,
    dto: CreateExerciseDto,
  ) {
    this.assertRole(role, EDIT_ROLES);

    return this.prisma.exercise.create({
      data: {
        organizationId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        instructions: dto.instructions.trim(),
        bodyRegion: dto.bodyRegion?.trim() || null,
        difficulty: dto.difficulty,
        equipment: dto.equipment?.trim() || null,
      },
    });
  }

  async list(organizationId: string, role: OrganizationRole) {
    this.assertRole(role, READ_ROLES);

    return this.prisma.exercise.findMany({
      where: {
        organizationId,
        status: ExerciseStatus.ACTIVE,
      },
      orderBy: { title: 'asc' },
    });
  }

  async get(
    organizationId: string,
    exerciseId: string,
    role: OrganizationRole,
  ) {
    this.assertRole(role, READ_ROLES);

    const exercise = await this.prisma.exercise.findFirst({
      where: {
        id: exerciseId,
        organizationId,
        status: ExerciseStatus.ACTIVE,
      },
    });

    if (!exercise) {
      throw new NotFoundException('Exercise not found');
    }

    return exercise;
  }

  async update(
    organizationId: string,
    exerciseId: string,
    role: OrganizationRole,
    dto: UpdateExerciseDto,
  ) {
    this.assertRole(role, EDIT_ROLES);
    await this.requireExercise(organizationId, exerciseId);

    const data: Prisma.ExerciseUpdateManyMutationInput = {};

    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.description !== undefined) {
      data.description = dto.description.trim() || null;
    }
    if (dto.instructions !== undefined) {
      data.instructions = dto.instructions.trim();
    }
    if (dto.bodyRegion !== undefined) {
      data.bodyRegion = dto.bodyRegion.trim() || null;
    }
    if (dto.difficulty !== undefined) data.difficulty = dto.difficulty;
    if (dto.equipment !== undefined) {
      data.equipment = dto.equipment.trim() || null;
    }

    await this.prisma.exercise.updateMany({
      where: {
        id: exerciseId,
        organizationId,
        status: ExerciseStatus.ACTIVE,
      },
      data,
    });

    return this.get(organizationId, exerciseId, role);
  }

  async archive(
    organizationId: string,
    exerciseId: string,
    role: OrganizationRole,
  ) {
    this.assertRole(role, EDIT_ROLES);
    await this.requireExercise(organizationId, exerciseId);

    await this.prisma.exercise.updateMany({
      where: {
        id: exerciseId,
        organizationId,
        status: ExerciseStatus.ACTIVE,
      },
      data: { status: ExerciseStatus.ARCHIVED },
    });

    return { archived: true };
  }

  private async requireExercise(
    organizationId: string,
    exerciseId: string,
  ) {
    const exercise = await this.prisma.exercise.findFirst({
      where: {
        id: exerciseId,
        organizationId,
        status: ExerciseStatus.ACTIVE,
      },
      select: { id: true },
    });

    if (!exercise) {
      throw new NotFoundException('Exercise not found');
    }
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