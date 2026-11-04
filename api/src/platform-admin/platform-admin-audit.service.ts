import { Injectable } from '@nestjs/common';
import { AuditEventType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class PlatformAdminAuditService {
  constructor(private prisma: PrismaService) {}

  async record(
    actorUserId: string,
    targetType: string,
    targetId: string,
    eventType: AuditEventType,
    details?: unknown,
  ) {
    await this.prisma.auditEvent.create({
      data: {
        actorUserId,
        targetType,
        targetId,
        eventType,
        details: details ?? undefined,
      },
    });
  }
}