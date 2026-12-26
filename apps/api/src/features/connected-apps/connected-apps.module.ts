import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  OAuthAccessToken,
  OAuthRefreshToken,
} from 'src/auth/entities/oauth-token.entities';
import { OAuthConsent } from 'src/auth/entities/oauth-consent.entity';
import { OAuthClientResource } from 'src/auth/entities/oauth-client-resource.entity';
import { OAuthAppUsage } from 'src/auth/entities/oauth-app-usage.entity';
import { OAuthClient } from 'src/auth/entities/oauth-client.entity';
import { ConnectedAppsController } from './connected-apps.controller';
import { ConnectedAppsService } from './connected-apps.service';

/** Apps a user connected with OAuth, and what the consent page shows. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      OAuthAccessToken,
      OAuthAppUsage,
      OAuthClient,
      OAuthClientResource,
      OAuthConsent,
      OAuthRefreshToken,
    ]),
  ],
  controllers: [ConnectedAppsController],
  providers: [ConnectedAppsService],
})
export class ConnectedAppsModule {}
