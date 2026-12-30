import { GualletClientImpl } from './../GualletClient';
import {
  CreatePropertyRequest,
  MoneyDto,
  PropertyDto,
  UpdatePropertyRequest,
} from './properties.models';

const PROPERTIES_PATH = 'properties';

export class PropertiesApi {
  constructor(private readonly client: GualletClientImpl) {}

  async getAll(): Promise<PropertyDto[]> {
    return await this.client.get<PropertyDto[]>({ path: PROPERTIES_PATH });
  }

  async get(id: string): Promise<PropertyDto> {
    return await this.client.get<PropertyDto>({
      path: `${PROPERTIES_PATH}/${id}`,
    });
  }

  async create(request: CreatePropertyRequest): Promise<PropertyDto> {
    return await this.client.post<PropertyDto, CreatePropertyRequest>({
      path: PROPERTIES_PATH,
      payload: request,
    });
  }

  async update(
    id: string,
    request: UpdatePropertyRequest,
  ): Promise<PropertyDto> {
    return await this.client.patch<PropertyDto, UpdatePropertyRequest>({
      path: `${PROPERTIES_PATH}/${id}`,
      payload: request,
    });
  }

  async delete(id: string): Promise<PropertyDto> {
    return await this.client.fetch_delete<PropertyDto>({
      path: `${PROPERTIES_PATH}/${id}`,
    });
  }

  /** Adds the valuation of a day (`YYYY-MM-DD`), or replaces the one it has. */
  async setValuation(
    id: string,
    date: string,
    value: MoneyDto,
  ): Promise<PropertyDto> {
    return await this.client.put<PropertyDto, { value: MoneyDto }>({
      path: `${PROPERTIES_PATH}/${id}/valuations/${date}`,
      payload: { value },
    });
  }

  async deleteValuation(id: string, date: string): Promise<PropertyDto> {
    return await this.client.fetch_delete<PropertyDto>({
      path: `${PROPERTIES_PATH}/${id}/valuations/${date}`,
    });
  }
}
