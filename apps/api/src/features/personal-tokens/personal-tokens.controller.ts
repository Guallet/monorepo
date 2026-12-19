import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import { CreatePersonalTokenDto } from './dto/create-personal-token.dto';
import {
  CreatedPersonalTokenDto,
  PersonalTokenDto,
} from './dto/personal-token.dto';
import { PersonalTokensService } from './personal-tokens.service';

/**
 * A user's personal access tokens. Session-only: never add `@ApiScopes` here,
 * or a token could create or revoke tokens.
 */
@ApiTags('Personal access tokens')
@Controller('personal-tokens')
export class PersonalTokensController {
  constructor(private readonly personalTokensService: PersonalTokensService) {}

  @ApiOperation({ summary: 'getPersonalTokens' })
  @ApiOkResponse({ type: () => PersonalTokenDto, isArray: true })
  @Get()
  async findAll(
    @RequestUser() user: UserPrincipal,
  ): Promise<PersonalTokenDto[]> {
    const tokens = await this.personalTokensService.findAll(user.id);
    return tokens.map((token) => PersonalTokenDto.fromRecord(token));
  }

  @ApiOperation({ summary: 'createPersonalToken' })
  @ApiBody({ type: CreatePersonalTokenDto })
  @ApiCreatedResponse({
    description: 'The token, including its secret, which is shown only once',
    type: CreatedPersonalTokenDto,
  })
  @HttpCode(HttpStatus.CREATED)
  @Post()
  async create(
    @RequestUser() user: UserPrincipal,
    @Body() request: CreatePersonalTokenDto,
  ): Promise<CreatedPersonalTokenDto> {
    const { record, token } = await this.personalTokensService.create(
      user.id,
      request,
    );
    return { ...PersonalTokenDto.fromRecord(record), token };
  }

  @ApiOperation({ summary: 'revokePersonalToken' })
  @ApiParam({ name: 'id', type: String, description: 'The token ID' })
  @ApiNoContentResponse({ description: 'The token was revoked' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  async revoke(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
  ): Promise<void> {
    await this.personalTokensService.revoke(user.id, id);
  }
}
