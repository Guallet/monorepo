import { GualletClientImpl } from './../GualletClient';
import {
  CreatedPersonalTokenDto,
  CreatePersonalTokenRequest,
  PersonalTokenDto,
} from './personal-tokens.models';

const PERSONAL_TOKENS_PATH = 'personal-tokens';

export class PersonalTokensApi {
  constructor(private readonly client: GualletClientImpl) {}

  async getAll(): Promise<PersonalTokenDto[]> {
    return await this.client.get<PersonalTokenDto[]>({
      path: PERSONAL_TOKENS_PATH,
    });
  }

  async create(
    request: CreatePersonalTokenRequest,
  ): Promise<CreatedPersonalTokenDto> {
    return await this.client.post<
      CreatedPersonalTokenDto,
      CreatePersonalTokenRequest
    >({
      path: PERSONAL_TOKENS_PATH,
      payload: request,
    });
  }

  async delete(tokenId: string): Promise<void> {
    await this.client.fetch_delete<void>({
      path: `${PERSONAL_TOKENS_PATH}/${tokenId}`,
    });
  }
}
