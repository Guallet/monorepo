import { GualletClientImpl } from './../GualletClient';
import { ConnectedAppDto, OAuthAppInfoDto } from './connected-apps.models';

const CONNECTED_APPS_PATH = 'connected-apps';

export class ConnectedAppsApi {
  constructor(private readonly client: GualletClientImpl) {}

  async getAll(): Promise<ConnectedAppDto[]> {
    return await this.client.get<ConnectedAppDto[]>({
      path: CONNECTED_APPS_PATH,
    });
  }

  /** Details of an app asking for access, for the consent page. */
  async getAppInfo(clientId: string): Promise<OAuthAppInfoDto> {
    return await this.client.get<OAuthAppInfoDto>({
      path: `${CONNECTED_APPS_PATH}/apps/${encodeURIComponent(clientId)}`,
    });
  }

  /** Disconnects the app: its access stops at once. */
  async revoke(clientId: string): Promise<void> {
    await this.client.fetch_delete<void>({
      path: `${CONNECTED_APPS_PATH}/${encodeURIComponent(clientId)}`,
    });
  }
}
