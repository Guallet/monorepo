import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OAuthClientResource } from 'src/auth/entities/oauth-client-resource.entity';
import { OAuthClient } from 'src/auth/entities/oauth-client.entity';
import { DeveloperAppsController } from './developer-apps.controller';
import { DeveloperAppsService } from './developer-apps.service';

/** Self-service OAuth apps that call this API. */
@Module({
  imports: [TypeOrmModule.forFeature([OAuthClient, OAuthClientResource])],
  controllers: [DeveloperAppsController],
  providers: [DeveloperAppsService],
})
export class DeveloperAppsModule {}
