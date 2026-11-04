
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import { AuditLogQueryDto } from './dto/audit-log-query.dto.js';

@Injectable()
export class PlatformAuditQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AuditLogQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));

    const from = query.from ? new Date(query.from) : undefined;
    const to = query.to ? new Date(query.to) : undefined;

    if (from && to && from > to) {
      throw new BadRequestException(
        'The from date must be earlier than or equal to the to date.',
      );
    }

    const where: Prisma.AuditEventWhereInput = {
      ...(query.eventType && { eventType: query.eventType }),
      ...(query.targetType && { targetType: query.targetType }),
      ...(query.actorUserId && { actorUserId: query.actorUserId }),
      ...(from || to
        ? {
            createdAt: {
              ...(from && { gte: from }),
              ...(to && { lte: to }),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: {
            select: {
              id: true,
              email: true,
              displayName: true,
              platformRole: true,
            },
          },
        },
      }),
      this.prisma.auditEvent.count({ where }),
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

  async getById(id: string) {
    const event = await this.prisma.auditEvent.findUnique({
      where: { id },
      include: {
        actor: {
          select: {
            id: true,
            email: true,
            displayName: true,
            platformRole: true,
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException('Audit event not found.');
    }

    return event;
  }
}
