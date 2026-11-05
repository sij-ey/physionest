import { IsEnum } from 'class-validator';
import { TreatmentPlanStatus } from '@prisma/client';

export class UpdateTreatmentPlanStatusDto {
  @IsEnum(TreatmentPlanStatus)
  status!: TreatmentPlanStatus;
}