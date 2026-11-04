import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FirebaseAuthGuard } from '../auth/firebase-auth.guard.js';
import { ProgramsService } from './programs.service.js';
import { RecordCompletionDto } from './dto/record-completion.dto.js';
import { EmailVerifiedGuard } from '../auth/email-verified.guard.js';

@Controller('patient/assignments')
@ApiTags('Patient Exercise Programs')
@ApiBearerAuth()
@UseGuards(FirebaseAuthGuard, EmailVerifiedGuard)
export class PatientProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get()
  @ApiOperation({ summary: 'List assignments for the signed-in patient' })
  listMine(@Req() req: { appUser: { id: string } }) {
    return this.programsService.listMyAssignments(req.appUser.id);
  }

  @Post(':assignmentId/completions')
  @ApiOperation({ summary: 'Record completion, skipping, or feedback' })
  recordCompletion(
    @Param('assignmentId') assignmentId: string,
    @Body() dto: RecordCompletionDto,
    @Req() req: { appUser: { id: string } },
  ) {
    return this.programsService.recordCompletion(
      req.appUser.id,
      assignmentId,
      dto,
    );
  }
}