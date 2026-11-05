import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { PatientsModule } from './patients/patients.module.js';
import { ExercisesModule } from './exercises/exercises.module.js';
import { ProgramsModule } from './programs/programs.module.js';
import { PlatformAdminModule } from './platform-admin/platform-admin.module.js';
import { ClinicalAssessmentsModule } from './clinical-assessments/clinical-assessments.module.js';
import { TreatmentPlansModule } from './treatment-plans/treatment-plans.module.js';

export const { ObserveModule, ObserveInstrument } =
  createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    PrismaModule,
    AuthModule,
    PatientsModule,
    OrganizationsModule,
    ExercisesModule,
    ProgramsModule,
    PlatformAdminModule,
    ClinicalAssessmentsModule,
    TreatmentPlansModule,

    // ObserveModule.forRoot({
    //   appKey: process.env.OBSERVE_APP_KEY || 'YOUR_APP_KEY',
    //   appSecret: process.env.OBSERVE_APP_SECRET || 'YOUR_APP_SECRET',
    //   serviceId: 'api',
    //   debug: true,
    // }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
