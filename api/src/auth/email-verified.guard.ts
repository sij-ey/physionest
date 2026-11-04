
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

interface FirebaseClaims {
  uid: string;
  email_verified?: boolean;
}

type AuthenticatedRequest = Request & {
  firebaseUser?: FirebaseClaims;
};

@Injectable()
export class EmailVerifiedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const firebaseUser = request.firebaseUser;

    if (!firebaseUser?.uid) {
      throw new ForbiddenException(
        'Authentication is required.',
      );
    }

    if (firebaseUser.email_verified !== true) {
      throw new ForbiddenException(
        'Please verify your email address before accessing this resource.',
      );
    }

    return true;
  }
}
