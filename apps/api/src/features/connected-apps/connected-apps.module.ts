import { Module } from '@nestjs/common';
import { ConnectedAppsController } from './connected-apps.controller';
import { ConnectedAppsService } from './connected-apps.service';

/** Apps a user connected with OAuth, and what the consent page shows. */
@Module({
  controllers: [ConnectedAppsController],
  providers: [ConnectedAppsService],
})
export class ConnectedAppsModule {}
