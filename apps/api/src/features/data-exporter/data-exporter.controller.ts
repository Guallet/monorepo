import {
  Controller,
  Post,
  Body,
  Logger,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiResponse,
  ApiOperation,
  ApiBody,
  ApiHeader,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserThrottlerGuard } from 'src/auth/user-throttler.guard';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { DataExportRequestDto } from './dto/data-export-request.dto';
import { DataExportResponseDto } from './dto/data-export-response.dto';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import { RequestLanguage } from 'src/utils/request-language.decorator';
import type { SupportedLanguage } from 'src/utils/language';
import {
  EXPORT_DATA_QUEUE,
  EXPORT_DATA_JOB,
  ExportJobData,
} from './processors/export-data.processor';

@ApiTags('Data Import / Export')
@Controller('data')
export class DataExporterController {
  private readonly logger = new Logger(DataExporterController.name);

  constructor(
    @InjectQueue(EXPORT_DATA_QUEUE)
    private readonly exportQueue: Queue<ExportJobData>,
  ) {}

  @ApiOperation({ summary: 'exportData' })
  @ApiBody({ type: () => DataExportRequestDto })
  @ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: 'Language of the email, unless the user has saved one',
  })
  @Post('export')
  @UseGuards(UserThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiResponse({
    status: HttpStatus.ACCEPTED,
    description: 'Export job has been queued for processing',
    type: DataExportResponseDto,
  })
  @ApiTooManyRequestsResponse({
    description: 'More than 5 exports in one minute',
  })
  async exportData(
    @RequestUser() user: UserPrincipal,
    @Body() dto: DataExportRequestDto,
    @RequestLanguage() language?: SupportedLanguage,
  ): Promise<DataExportResponseDto> {
    const { format = 'csv' } = dto;
    this.logger.log(
      `${format.toUpperCase()} export request from user ${user.id}, enqueueing job`,
    );

    const job = await this.exportQueue.add(
      EXPORT_DATA_JOB,
      { userId: user.id, dto, language },
      {
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    );

    this.logger.log(
      `${format.toUpperCase()} export job ${job.id} queued for user ${user.id}`,
    );

    return {
      message: `${format.toUpperCase()} export started. You will receive an email with the file when the export is complete.`,
    };
  }
}
