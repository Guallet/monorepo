import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import { ConnectedAppsService } from './connected-apps.service';
import { ConnectedAppDto, OAuthAppInfoDto } from './dto/connected-app.dto';

const CLIENT_ID_PARAM = {
  name: 'clientId',
  type: String,
  description: "The app's OAuth client ID",
};

/**
 * Apps the user connected with OAuth. Session-only: never add `@ApiScopes`
 * here, or an app could see or revoke other apps' access.
 */
@ApiTags('Connected apps')
@Controller('connected-apps')
export class ConnectedAppsController {
  constructor(private readonly connectedAppsService: ConnectedAppsService) {}

  @ApiOperation({ summary: 'getConnectedApps' })
  @ApiOkResponse({ type: () => ConnectedAppDto, isArray: true })
  @Get()
  async findAll(
    @RequestUser() user: UserPrincipal,
  ): Promise<ConnectedAppDto[]> {
    const apps = await this.connectedAppsService.findAll(user.id);
    return apps.map((app) => ConnectedAppDto.fromRecord(app));
  }

  @ApiOperation({ summary: 'getOAuthAppInfo' })
  @ApiParam(CLIENT_ID_PARAM)
  @ApiOkResponse({
    description:
      'Details of an app asking for access, for the consent page. Any signed-in user may read them.',
    type: OAuthAppInfoDto,
  })
  @Get('apps/:clientId')
  async findAppInfo(
    @Param('clientId') clientId: string,
  ): Promise<OAuthAppInfoDto> {
    return OAuthAppInfoDto.fromRecord(
      await this.connectedAppsService.findAppInfo(clientId),
    );
  }

  @ApiOperation({ summary: 'revokeConnectedApp' })
  @ApiParam(CLIENT_ID_PARAM)
  @ApiNoContentResponse({
    description:
      "The app's access was revoked: its consents are deleted and its tokens stop working",
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':clientId')
  async revoke(
    @RequestUser() user: UserPrincipal,
    @Param('clientId') clientId: string,
  ): Promise<void> {
    await this.connectedAppsService.revoke(user.id, clientId);
  }
}
