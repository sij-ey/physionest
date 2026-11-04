
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PlatformAdminController } from './platform-admin.controller.js';
import { PlatformAdminService } from './platform-admin.service.js';
import { PlatformAdminAuditService } from './platform-admin-audit.service.js';
import { PlatformAuditQueryService } from './platform-audit-query.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PlatformAdminController],
  providers: [PlatformAdminService, PlatformAdminAuditService, PlatformAuditQueryService],
})
export class PlatformAdminModule {}
