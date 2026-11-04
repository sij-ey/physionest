import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { CompletionStatus } from '@prisma/client';

export class RecordCompletionDto {
  @IsString()
  programItemId!: string;

  @IsEnum(CompletionStatus)
  status!: CompletionStatus;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  feedback?: string;
}