import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  applicationDefault,
  getApp,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';

import { getAuth, type Auth } from 'firebase-admin/auth';

@Injectable()
export class FirebaseAdminService {
  private readonly app: App;

  constructor(private readonly config: ConfigService) {
    const projectId = this.config.get<string>('FIREBASE_PROJECT_ID');

    if (!projectId) {
      throw new Error('FIREBASE_PROJECT_ID is not configured.');
    }

    this.app = getApps().length
      ? getApp()
      : initializeApp({
          credential: applicationDefault(),
          projectId,
        });
  }

  get auth(): Auth {
    return getAuth(this.app);
  }
}