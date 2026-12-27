import { GualletClientImpl } from './../GualletClient';
import {
  CreateDeveloperAppRequest,
  CreatedDeveloperAppDto,
  DeveloperAppDto,
  DeveloperAppSecretDto,
  DeveloperAppsSettingsDto,
  UpdateDeveloperAppRequest,
} from './developer-apps.models';

const DEVELOPER_APPS_PATH = 'developer/apps';

export class DeveloperAppsApi {
  constructor(private readonly client: GualletClientImpl) {}

  async getAll(): Promise<DeveloperAppDto[]> {
    return await this.client.get<DeveloperAppDto[]>({
      path: DEVELOPER_APPS_PATH,
    });
  }

  /** Whether this server lets users register apps. */
  async getSettings(): Promise<DeveloperAppsSettingsDto> {
    return await this.client.get<DeveloperAppsSettingsDto>({
      path: `${DEVELOPER_APPS_PATH}/settings`,
    });
  }

  async get(clientId: string): Promise<DeveloperAppDto> {
    return await this.client.get<DeveloperAppDto>({
      path: `${DEVELOPER_APPS_PATH}/${clientId}`,
    });
  }

  async create(
    request: CreateDeveloperAppRequest,
  ): Promise<CreatedDeveloperAppDto> {
    return await this.client.post<
      CreatedDeveloperAppDto,
      CreateDeveloperAppRequest
    >({
      path: DEVELOPER_APPS_PATH,
      payload: request,
    });
  }

  async update(
    clientId: string,
    request: UpdateDeveloperAppRequest,
  ): Promise<DeveloperAppDto> {
    return await this.client.patch<DeveloperAppDto, UpdateDeveloperAppRequest>({
      path: `${DEVELOPER_APPS_PATH}/${clientId}`,
      payload: request,
    });
  }

  async rotateSecret(clientId: string): Promise<DeveloperAppSecretDto> {
    return await this.client.post<DeveloperAppSecretDto, undefined>({
      path: `${DEVELOPER_APPS_PATH}/${clientId}/secret`,
      payload: undefined,
    });
  }

  async delete(clientId: string): Promise<void> {
    await this.client.fetch_delete<void>({
      path: `${DEVELOPER_APPS_PATH}/${clientId}`,
    });
  }
}
