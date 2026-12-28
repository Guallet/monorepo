import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Queue } from 'bullmq';
import {
  IMPORT_DATA_QUEUE,
  ImportJobData,
} from './processors/import-data.processor';

/** Import jobs keep the uploaded file in Redis, also once they have run. */
@Injectable()
export class ImportJobsCleanupListener {
  private readonly logger = new Logger(ImportJobsCleanupListener.name);

  constructor(
    @InjectQueue(IMPORT_DATA_QUEUE)
    private readonly importQueue: Queue<ImportJobData>,
  ) {}

  @OnEvent('user.deleted')
  async handleUserDeleted({ userId }: { userId: string }): Promise<void> {
    try {
      // Only ids: the jobs themselves can be large.
      const jobIds = await this.importQueue.getRanges(
        ['waiting', 'prioritized', 'delayed', 'active', 'completed', 'failed'],
        0,
        -1,
      );
      for (const jobId of jobIds) {
        if (await this.isOwner(jobId, userId)) {
          await this.removeJob(jobId, userId);
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed to remove the import jobs of deleted user ${userId}`,
        error,
      );
    }
  }

  async removeJob(jobId: string, userId: string): Promise<void> {
    if (await this.importQueue.remove(jobId)) {
      return;
    }
    // A running job cannot be removed, so only its file is. The run fails, as
    // its user is gone.
    const job = await this.importQueue.getJob(jobId);
    await job?.updateData({ userId, dto: { format: job.data.dto.format } });
  }

  private async isOwner(jobId: string, userId: string): Promise<boolean> {
    if (jobId.startsWith(`${userId}_`)) {
      return true;
    }
    // Jobs queued before the owner was part of the id have a numeric one.
    if (!/^\d+$/.test(jobId)) {
      return false;
    }
    const job = await this.importQueue.getJob(jobId);
    return job?.data.userId === userId;
  }
}
