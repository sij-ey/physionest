
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

interface AuthenticatedRequest extends Request {
  appUser?: {
    id: string;
    platformRole?: string;
    status?: string;
  };
}

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request =
      context.switchToHttp().getRequest<AuthenticatedRequest>();

    const user = request.appUser;

    if (!user) {
      throw new UnauthorizedException('Authentication is required.');
    }

    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException('Your account is not active.');
    }

    if (user.platformRole !== 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Platform administrator privileges are required.',
      );
    }

    return true;
  }
}
