import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OrganizationAccessGuard } from '../organizations/organization-access.guard.js';
import { ExercisesController } from './exercises.controller.js';
import { ExercisesService } from './exercises.service.js';

@Module({
  imports: [AuthModule],
  controllers: [ExercisesController],
  providers: [ExercisesService, OrganizationAccessGuard],
})
export class ExercisesModule {}