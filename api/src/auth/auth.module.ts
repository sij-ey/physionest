import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { FirebaseAuthGuard } from './firebase-auth.guard.js';
import { EmailVerifiedGuard } from './email-verified.guard.js';
import { PlatformAdminGuard } from './platform-admin.guard.js';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    FirebaseAuthGuard,
    EmailVerifiedGuard,
    PlatformAdminGuard,
  ],
  exports: [AuthService, FirebaseAuthGuard, EmailVerifiedGuard, PlatformAdminGuard],
})
export class AuthModule {}