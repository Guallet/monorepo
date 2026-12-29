import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Queue } from 'bullmq';
import { UsersService } from '../users/users.service';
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
    private readonly usersService: UsersService,
  ) {}

  @OnEvent('user.deleted')
  async handleUserDeleted({ userId }: { userId: string }): Promise<void> {
    try {
      for (const jobId of await this.getJobIds()) {
        if ((await this.getOwner(jobId)) === userId) {
          await this.removeJob(jobId, userId);
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed to remove the import jobs of deleted user ${userId}. The hourly cleanup will retry`,
        error,
      );
    }
  }

  /**
   * Retries what `handleUserDeleted` missed: Redis was down, or the API stopped
   * between deleting the user and removing their jobs.
   */
  @Cron(CronExpression.EVERY_HOUR, { name: 'orphaned-import-jobs-cleanup' })
  async removeOrphanedJobs(): Promise<void> {
    try {
      const jobsByOwner = new Map<string, string[]>();
      for (const jobId of await this.getJobIds()) {
        const owner = await this.getOwner(jobId);
        if (owner) {
          jobsByOwner.set(owner, [...(jobsByOwner.get(owner) ?? []), jobId]);
        }
      }
      const existing = await this.usersService.findExistingIds([
        ...jobsByOwner.keys(),
      ]);
      for (const [owner, jobIds] of jobsByOwner) {
        if (!existing.has(owner)) {
          for (const jobId of jobIds) {
            await this.removeJob(jobId, owner);
          }
          this.logger.log(
            `Removed ${jobIds.length} import jobs of deleted user ${owner}`,
          );
        }
      }
    } catch (error) {
      this.logger.error('Failed to remove orphaned import jobs', error);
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

  /** Only ids: the jobs themselves can be large. */
  private async getJobIds(): Promise<string[]> {
    return this.importQueue.getRanges(
      ['waiting', 'prioritized', 'delayed', 'active', 'completed', 'failed'],
      0,
      -1,
    );
  }

  private async getOwner(jobId: string): Promise<string | undefined> {
    // Jobs queued before the owner was part of the id have a numeric one.
    if (/^\d+$/.test(jobId)) {
      return (await this.importQueue.getJob(jobId))?.data.userId;
    }
    const separator = jobId.lastIndexOf('_');
    return separator > 0 ? jobId.slice(0, separator) : undefined;
  }
}
