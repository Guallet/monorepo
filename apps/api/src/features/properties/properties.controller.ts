import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  PipeTransform,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ApiScopes } from 'src/auth/api-scopes.decorator';
import { RequestUser } from 'src/auth/request-user.decorator';
import { assertHasScope, hasScope } from 'src/auth/token-scopes';
import { UserPrincipal } from 'src/auth/user-principal';
import { isCalendarDay } from 'src/utils/calendar-day';
import { CreatePropertyDto } from './dto/create-property.dto';
import { SetPropertyValuationDto } from './dto/property-valuation.dto';
import { PropertyDto } from './dto/property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { Property } from './entities/property.entity';
import { PropertiesService } from './properties.service';

class ParseCalendarDayPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isCalendarDay(value)) {
      throw new BadRequestException('date must be a day in YYYY-MM-DD format');
    }
    return value;
  }
}

/** The answer tells whether an account exists, and its type and currency. */
const assertMayLinkMortgages = (
  user: UserPrincipal,
  dto: CreatePropertyDto | UpdatePropertyDto,
) => {
  if (dto.mortgageIds !== undefined) {
    assertHasScope(user, 'accounts:read', 'mortgageIds');
  }
};

const toDto = (user: UserPrincipal, property: Property) =>
  PropertyDto.fromDomain(property, {
    showDebt: hasScope(user, 'accounts:read'),
  });

const INVALID =
  'Invalid fields, amounts in more than one currency, or no purchase price and no valuation';
const LINK_CONFLICT = 'A mortgage is already linked to another property';

@ApiTags('Properties')
@Controller('properties')
export class PropertiesController {
  constructor(private readonly service: PropertiesService) {}

  @ApiOperation({ summary: "List the user's properties, sold ones included" })
  @ApiOkResponse({ type: PropertyDto, isArray: true })
  @ApiScopes('properties:read')
  @Get()
  async findAll(@RequestUser() user: UserPrincipal): Promise<PropertyDto[]> {
    const properties = await this.service.findAllUserProperties(user.id);
    return properties.map((property) => toDto(user, property));
  }

  @ApiOperation({ summary: 'Get a property' })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiOkResponse({ type: PropertyDto })
  @ApiNotFoundResponse({ description: 'Property not found' })
  @ApiScopes('properties:read')
  @Get(':id')
  async findOne(
    @RequestUser() user: UserPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PropertyDto> {
    return toDto(user, await this.service.findUserProperty(user.id, id));
  }

  @ApiOperation({ summary: 'Create a property' })
  @ApiBody({ type: CreatePropertyDto })
  @ApiCreatedResponse({ type: PropertyDto })
  @ApiBadRequestResponse({ description: INVALID })
  @ApiNotFoundResponse({ description: 'Mortgage account not found' })
  @ApiConflictResponse({ description: LINK_CONFLICT })
  @ApiScopes('properties:write')
  @Post()
  async create(
    @RequestUser() user: UserPrincipal,
    @Body() dto: CreatePropertyDto,
  ): Promise<PropertyDto> {
    assertMayLinkMortgages(user, dto);
    return toDto(user, await this.service.create(user.id, dto));
  }

  @ApiOperation({ summary: 'Update a property, or mark it as sold' })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: UpdatePropertyDto })
  @ApiOkResponse({ type: PropertyDto })
  @ApiBadRequestResponse({ description: INVALID })
  @ApiNotFoundResponse({
    description: 'Property or mortgage account not found',
  })
  @ApiConflictResponse({ description: LINK_CONFLICT })
  @ApiScopes('properties:write')
  @Patch(':id')
  async update(
    @RequestUser() user: UserPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePropertyDto,
  ): Promise<PropertyDto> {
    assertMayLinkMortgages(user, dto);
    return toDto(user, await this.service.update(user.id, id, dto));
  }

  @ApiOperation({ summary: 'Delete a property. Its mortgage accounts stay' })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiOkResponse({ description: 'The deleted property', type: PropertyDto })
  @ApiNotFoundResponse({ description: 'Property not found' })
  @ApiScopes('properties:write')
  @Delete(':id')
  async remove(
    @RequestUser() user: UserPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PropertyDto> {
    return toDto(user, await this.service.remove(user.id, id));
  }

  @ApiOperation({ summary: "Add or replace a day's valuation" })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiParam({ name: 'date', type: String, format: 'date' })
  @ApiBody({ type: SetPropertyValuationDto })
  @ApiOkResponse({ description: 'The updated property', type: PropertyDto })
  @ApiBadRequestResponse({
    description: 'Invalid value, another currency, or a day in the future',
  })
  @ApiNotFoundResponse({ description: 'Property not found' })
  @ApiScopes('properties:write')
  @Put(':id/valuations/:date')
  async setValuation(
    @RequestUser() user: UserPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date', ParseCalendarDayPipe) date: string,
    @Body() dto: SetPropertyValuationDto,
  ): Promise<PropertyDto> {
    return toDto(
      user,
      await this.service.setValuation(user.id, id, date, dto.value),
    );
  }

  @ApiOperation({ summary: "Delete a day's valuation" })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiParam({ name: 'date', type: String, format: 'date' })
  @ApiOkResponse({ description: 'The updated property', type: PropertyDto })
  @ApiBadRequestResponse({
    description: 'The property would have no purchase price and no valuation',
  })
  @ApiNotFoundResponse({ description: 'Property or valuation not found' })
  @ApiScopes('properties:write')
  @Delete(':id/valuations/:date')
  async removeValuation(
    @RequestUser() user: UserPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date', ParseCalendarDayPipe) date: string,
  ): Promise<PropertyDto> {
    return toDto(user, await this.service.removeValuation(user.id, id, date));
  }
}
