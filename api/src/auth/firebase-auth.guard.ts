import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FirebaseAdminService } from './firebase-admin.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly firebaseAdmin: FirebaseAdminService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authorization = request.headers.authorization;

    if (
      typeof authorization !== 'string' ||
      !authorization.startsWith('Bearer ')
    ) {
      throw new UnauthorizedException('Missing bearer token');
    }

    const token = authorization.slice('Bearer '.length).trim();

    if (!token) {
      throw new UnauthorizedException('Missing bearer token');
    }

    try {
      const decoded = await this.firebaseAdmin.auth.verifyIdToken(
        token,
        true,
      );

      const user = await this.prisma.user.upsert({
        where: { firebaseUid: decoded.uid },
        create: {
          firebaseUid: decoded.uid,
          email: decoded.email ?? null,
          displayName: decoded.name ?? null,
        },
        update: {
          displayName: decoded.name ?? undefined,
        },
        select: {
          id: true,
          firebaseUid: true,
          email: true,
          displayName: true,
          status: true,
          platformRole: true, 
        },
      });

      if (user.status !== 'ACTIVE') {
        throw new UnauthorizedException('Account is not active');
      }

      request.appUser = user;
      request.firebaseUser = decoded;

      return true;
    } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException('Invalid or expired authentication token');
    }
  }
}
