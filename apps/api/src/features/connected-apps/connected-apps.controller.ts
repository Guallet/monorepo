import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import { ConnectedAppsService } from './connected-apps.service';
import {
  ClientIdQueryDto,
  ConnectedAppDto,
  OAuthAppInfoDto,
} from './dto/connected-app.dto';

/**
 * Apps the user connected with OAuth. Session-only: never add `@ApiScopes`
 * here, or an app could see or revoke other apps' access.
 *
 * Client IDs are query parameters: those of MCP clients can be URLs, and some
 * proxies decode or refuse an encoded slash in a path.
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
  @ApiOkResponse({
    description:
      'Details of an app asking for access, for the consent page. Any signed-in user may read them.',
    type: OAuthAppInfoDto,
  })
  @Get('app-info')
  async findAppInfo(
    @Query() { clientId }: ClientIdQueryDto,
  ): Promise<OAuthAppInfoDto> {
    return OAuthAppInfoDto.fromRecord(
      await this.connectedAppsService.findAppInfo(clientId),
    );
  }

  @ApiOperation({ summary: 'revokeConnectedApp' })
  @ApiNoContentResponse({
    description:
      "The app's access was revoked: its consents are deleted and its tokens stop working",
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete()
  async revoke(
    @RequestUser() user: UserPrincipal,
    @Query() { clientId }: ClientIdQueryDto,
  ): Promise<void> {
    await this.connectedAppsService.revoke(user.id, clientId);
  }
}
