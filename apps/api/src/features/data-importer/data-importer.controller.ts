import {
  BadRequestException,
  Controller,
  Post,
  Get,
  Param,
  NotFoundException,
  Body,
  Logger,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiResponse,
  ApiOperation,
  ApiBody,
  ApiHeader,
  ApiParam,
  ApiBadRequestResponse,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserThrottlerGuard } from 'src/auth/user-throttler.guard';
import type { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { ImportJobsCleanupListener } from './import-jobs-cleanup.listener';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { DataImportRequestDto } from './dto/data-import-request.dto';
import { DataImportResponseDto } from './dto/data-import-response.dto';
import { DataImportStatusDto } from './dto/data-import-status.dto';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import { RequestLanguage } from 'src/utils/request-language.decorator';
import type { SupportedLanguage } from 'src/utils/language';
import {
  IMPORT_DATA_QUEUE,
  IMPORT_DATA_JOB,
  SUPPORTED_IMPORT_FORMATS,
  ImportJobData,
} from './processors/import-data.processor';

@ApiTags('Data Import / Export')
@Controller('data')
export class DataImporterController {
  private readonly logger = new Logger(DataImporterController.name);

  constructor(
    @InjectQueue(IMPORT_DATA_QUEUE)
    private readonly importQueue: Queue<ImportJobData>,
    private readonly usersService: UsersService,
    private readonly importJobsCleanup: ImportJobsCleanupListener,
  ) {}

  @ApiOperation({ summary: 'importData' })
  @ApiBody({ type: () => DataImportRequestDto })
  @ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: 'Language of the email, unless the user has saved one',
  })
  @Post('import')
  @UseGuards(UserThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiResponse({
    status: HttpStatus.ACCEPTED,
    description: 'Import job has been queued for processing',
    type: DataImportResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'The request is not valid, and nothing was queued. The message says ' +
      'which row or mapping to fix',
  })
  @ApiTooManyRequestsResponse({
    description: 'More than 10 imports in one minute',
  })
  async importData(
    @RequestUser() user: UserPrincipal,
    @Body() dto: DataImportRequestDto,
    @RequestLanguage() language?: SupportedLanguage,
  ): Promise<DataImportResponseDto> {
    const format = dto.format || 'csv';

    if (!SUPPORTED_IMPORT_FORMATS.includes(format)) {
      throw new BadRequestException(
        `Unsupported import format "${format}". Supported formats: ${SUPPORTED_IMPORT_FORMATS.join(', ')}`,
      );
    }

    this.logger.log(
      `${format.toUpperCase()} import request from user ${user.id}, enqueueing job`,
    );

    const job = await this.importQueue.add(
      IMPORT_DATA_JOB,
      { userId: user.id, dto, language },
      {
        jobId: `${user.id}_${randomUUID()}`,
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    );

    // The user can be deleted while this request runs. If the job was queued
    // after their import jobs were removed, nothing else would remove its file.
    let owner: User | null = null;
    try {
      owner = await this.usersService.findUserData(user.id);
    } finally {
      if (!owner) {
        await this.importJobsCleanup.removeJob(String(job.id), user.id);
      }
    }
    if (!owner) {
      throw new UnauthorizedException();
    }

    this.logger.log(
      `${format.toUpperCase()} import job ${job.id} queued for user ${user.id}`,
    );

    return {
      jobId: String(job.id),
      message: `${format.toUpperCase()} import started. You will receive an email when the import is complete.`,
      processedCount: 0,
      failedCount: 0,
    };
  }

  @Get('import/:jobId')
  @ApiOperation({ summary: 'Get import job status' })
  @ApiParam({ name: 'jobId', type: String })
  @ApiResponse({ status: 200, type: DataImportStatusDto })
  @ApiResponse({ status: 404, description: 'Import job not found' })
  async getImportStatus(
    @RequestUser() user: UserPrincipal,
    @Param('jobId') jobId: string,
  ): Promise<DataImportStatusDto> {
    if (!jobId.startsWith(`${user.id}_`)) {
      throw new NotFoundException('Import job not found');
    }

    const redis = await this.importQueue.getBackend().client;
    const key = this.importQueue.toKey(jobId);
    const state = await this.importQueue.getJobState(jobId);
    if (state === 'unknown') {
      throw new NotFoundException('Import job not found');
    }
    const [rawProgress, rawResult, failedReason] = await redis.hmget(
      key,
      'progress',
      'returnvalue',
      'failedReason',
    );
    const progress = rawProgress ? Number(rawProgress) : 0;
    const result = rawResult
      ? (JSON.parse(rawResult) as { processed?: number; failed?: number })
      : undefined;
    let status: DataImportStatusDto['status'] = 'queued';
    if (state === 'active') status = 'running';
    if (state === 'completed') status = 'completed';
    if (state === 'failed') status = 'failed';

    return {
      status,
      progress: Number.isFinite(progress) ? progress : 0,
      processedCount: result?.processed ?? 0,
      failedCount: result?.failed ?? 0,
      ...(status === 'failed' && failedReason
        ? { error: 'The import could not be completed.' }
        : {}),
    };
  }
}
