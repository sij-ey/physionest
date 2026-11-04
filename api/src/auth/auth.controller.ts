import {
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';

import { AuthService } from './auth.service.js';
import { FirebaseAuthGuard } from './firebase-auth.guard.js';

export interface AppUser {
  id: string;
  firebaseUid: string | null;
  email: string | null;
  displayName: string | null;
  status: string;
}

export interface AuthenticatedRequest extends Request {
  appUser: AppUser;
}

@ApiTags('Authentication')
@ApiBearerAuth()
@Controller('auth')
@UseGuards(FirebaseAuthGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    ) {}

    @Get('me')
    @ApiOperation({
        summary: 'Return the authenticated application user',
    })
    getMe(@Req() request: AuthenticatedRequest) {
        return {
        user: request.appUser,
        };
    }

    @Get('me/organizations')
    @ApiOperation({
        summary: 'List the authenticated user’s active organizations',
    })
    getMyOrganizations(
        @Req() request: AuthenticatedRequest,
    ) {
        return this.authService.getMyOrganizations(
        request.appUser.id,
        );
    }

    @Post('register')
    @UseGuards(FirebaseAuthGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Register/synchronize the authenticated user' })
    register(
    @Req() request: {
        appUser: {
        id: string;
        firebaseUid: string | null;
        email: string | null;
        displayName: string | null;
        status: string;
        };
    },
    ) {
    return {
        message: 'Account registered successfully',
        user: request.appUser,
    };
    }

    @Post('login')
    @UseGuards(FirebaseAuthGuard)
    @ApiBearerAuth()
    @ApiOperation({ summary: 'Return the authenticated user profile' })
    login(
    @Req() request: {
        appUser: {
        id: string;
        firebaseUid: string | null;
        email: string | null;
        displayName: string | null;
        status: string;
        };
    },
    ) {
    return {
        message: 'Login successful',
        user: request.appUser,
    };
    }
}