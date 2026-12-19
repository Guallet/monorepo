import { Module } from '@nestjs/common';
import { DeveloperAppsController } from './developer-apps.controller';
import { DeveloperAppsService } from './developer-apps.service';

/** Self-service OAuth apps that call this API. */
@Module({
  controllers: [DeveloperAppsController],
  providers: [DeveloperAppsService],
})
export class DeveloperAppsModule {}
