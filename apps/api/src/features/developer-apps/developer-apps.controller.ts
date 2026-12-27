import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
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
import { fromNodeHeaders } from 'better-auth/node';
import type { Request } from 'express';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import { CreateDeveloperAppDto } from './dto/create-developer-app.dto';
import {
  CreatedDeveloperAppDto,
  DeveloperAppDto,
  DeveloperAppSecretDto,
  DeveloperAppsSettingsDto,
} from './dto/developer-app.dto';
import { UpdateDeveloperAppDto } from './dto/update-developer-app.dto';
import { DeveloperAppsService } from './developer-apps.service';

const CLIENT_ID_PARAM = {
  name: 'clientId',
  type: String,
  description: "The app's OAuth client ID",
};

/**
 * OAuth apps the user registered to call this API. Session-only: never add
 * `@ApiScopes` here, or an app could change its own registration.
 */
@ApiTags('Developer apps')
@Controller('developer/apps')
export class DeveloperAppsController {
  constructor(private readonly developerAppsService: DeveloperAppsService) {}

  @ApiOperation({ summary: 'getDeveloperApps' })
  @ApiOkResponse({ type: () => DeveloperAppDto, isArray: true })
  @Get()
  async findAll(
    @RequestUser() user: UserPrincipal,
  ): Promise<DeveloperAppDto[]> {
    const apps = await this.developerAppsService.findAll(user.id);
    return apps.map((app) => DeveloperAppDto.fromRecord(app));
  }

  // Before `:clientId`, which would match it. Client IDs are random.
  @ApiOperation({ summary: 'getDeveloperAppsSettings' })
  @ApiOkResponse({ type: DeveloperAppsSettingsDto })
  @Get('settings')
  getSettings(): DeveloperAppsSettingsDto {
    return { enabled: this.developerAppsService.isEnabled };
  }

  @ApiOperation({ summary: 'createDeveloperApp' })
  @ApiBody({ type: CreateDeveloperAppDto })
  @ApiCreatedResponse({
    description:
      "The app, with a confidential app's client secret, which is shown only once",
    type: CreatedDeveloperAppDto,
  })
  @HttpCode(HttpStatus.CREATED)
  @Post()
  async create(
    @RequestUser() user: UserPrincipal,
    @Req() request: Request,
    @Body() body: CreateDeveloperAppDto,
  ): Promise<CreatedDeveloperAppDto> {
    const { record, clientSecret } = await this.developerAppsService.create(
      user.id,
      fromNodeHeaders(request.headers),
      body,
    );
    return { ...DeveloperAppDto.fromRecord(record), clientSecret };
  }

  @ApiOperation({ summary: 'getDeveloperApp' })
  @ApiParam(CLIENT_ID_PARAM)
  @ApiOkResponse({ type: DeveloperAppDto })
  @Get(':clientId')
  async findOne(
    @RequestUser() user: UserPrincipal,
    @Param('clientId') clientId: string,
  ): Promise<DeveloperAppDto> {
    return DeveloperAppDto.fromRecord(
      await this.developerAppsService.findOne(user.id, clientId),
    );
  }

  @ApiOperation({ summary: 'updateDeveloperApp' })
  @ApiParam(CLIENT_ID_PARAM)
  @ApiBody({ type: UpdateDeveloperAppDto })
  @ApiOkResponse({ type: DeveloperAppDto })
  @Patch(':clientId')
  async update(
    @RequestUser() user: UserPrincipal,
    @Req() request: Request,
    @Param('clientId') clientId: string,
    @Body() body: UpdateDeveloperAppDto,
  ): Promise<DeveloperAppDto> {
    return DeveloperAppDto.fromRecord(
      await this.developerAppsService.update(
        user.id,
        fromNodeHeaders(request.headers),
        clientId,
        body,
      ),
    );
  }

  @ApiOperation({ summary: 'rotateDeveloperAppSecret' })
  @ApiParam(CLIENT_ID_PARAM)
  @ApiCreatedResponse({
    description: 'The new secret; the old one has stopped working',
    type: DeveloperAppSecretDto,
  })
  @HttpCode(HttpStatus.CREATED)
  @Post(':clientId/secret')
  async rotateSecret(
    @RequestUser() user: UserPrincipal,
    @Req() request: Request,
    @Param('clientId') clientId: string,
  ): Promise<DeveloperAppSecretDto> {
    const clientSecret = await this.developerAppsService.rotateSecret(
      user.id,
      fromNodeHeaders(request.headers),
      clientId,
    );
    return { clientSecret };
  }

  @ApiOperation({ summary: 'deleteDeveloperApp' })
  @ApiParam(CLIENT_ID_PARAM)
  @ApiNoContentResponse({
    description: "The app, its tokens and users' consents were deleted",
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':clientId')
  async remove(
    @RequestUser() user: UserPrincipal,
    @Req() request: Request,
    @Param('clientId') clientId: string,
  ): Promise<void> {
    await this.developerAppsService.remove(
      user.id,
      fromNodeHeaders(request.headers),
      clientId,
    );
  }
}
