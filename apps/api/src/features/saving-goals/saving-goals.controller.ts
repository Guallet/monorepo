import { ApiScopes } from 'src/auth/api-scopes.decorator';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Logger,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SavingGoalsService } from './saving-goals.service';
import { CreateSavingGoalDto } from './dto/create-saving-goal.dto';
import { UpdateSavingGoalDto } from './dto/update-saving-goal.dto';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiParam,
  ApiOkResponse,
  ApiTags,
  ApiOperation,
} from '@nestjs/swagger';
import { SavingGoalDto } from './dto/saving-goal.dto';
import { SavingGoal } from './entities/saving-goal.entity';
import { RequestUser } from 'src/auth/request-user.decorator';
import { hasScope } from 'src/auth/token-scopes';
import { UserPrincipal } from 'src/auth/user-principal';

@ApiTags('Saving Goals')
@Controller('saving-goals')
export class SavingGoalsController {
  private readonly logger = new Logger(SavingGoalsController.name);

  constructor(private readonly savingGoalsService: SavingGoalsService) {}

  @ApiOperation({ summary: 'create' })
  @ApiBody({ type: CreateSavingGoalDto })
  @ApiCreatedResponse({
    description: 'The record has been successfully created.',
    type: SavingGoalDto,
  })
  @ApiBadRequestResponse({
    description:
      'Invalid fields, or an account that is not yours or uses another currency',
  })
  @HttpCode(HttpStatus.CREATED)
  @ApiScopes('budgets:write')
  @Post()
  async create(
    @RequestUser() user: UserPrincipal,
    @Body() createSavingGoalDto: CreateSavingGoalDto,
  ): Promise<SavingGoalDto> {
    const savingGoal = await this.savingGoalsService.create({
      userId: user.id,
      request: createSavingGoalDto,
    });
    return this.toDto(user, savingGoal);
  }

  @ApiOperation({ summary: 'findAll' })
  @ApiOkResponse({
    description: 'A list of saving goals for the user',
    type: [SavingGoalDto],
  })
  @ApiScopes('budgets:read')
  @Get()
  async findAll(@RequestUser() user: UserPrincipal): Promise<SavingGoalDto[]> {
    const goals = await this.savingGoalsService.findAllUserSavingGoals({
      userId: user.id,
    });
    const accounts = await this.findVisibleAccounts(user);
    return goals.map((goal) => SavingGoalDto.fromDomain(goal, accounts));
  }

  @ApiOperation({ summary: 'findOne' })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'The ID of the saving goal to retrieve',
  })
  @ApiOkResponse({
    description: 'The requested saving goal',
    type: SavingGoalDto,
  })
  @ApiScopes('budgets:read')
  @Get(':id')
  async findOne(
    @RequestUser() user: UserPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SavingGoalDto> {
    const goal = await this.savingGoalsService.findByIdForUser({
      id: id,
      userId: user.id,
    });
    return this.toDto(user, goal);
  }

  @ApiOperation({ summary: 'update' })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'The ID of the saving goal to update',
  })
  @ApiOkResponse({
    description: 'The Updated saving goal',
    type: SavingGoalDto,
  })
  @ApiBadRequestResponse({
    description:
      'Invalid fields, or an account that is not yours or uses another currency',
  })
  @ApiBody({ type: UpdateSavingGoalDto })
  @ApiScopes('budgets:write')
  @Patch(':id')
  async update(
    @RequestUser() user: UserPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateSavingGoalDto: UpdateSavingGoalDto,
  ): Promise<SavingGoalDto> {
    const goal = await this.savingGoalsService.update({
      userId: user.id,
      savingGoalId: id,
      request: updateSavingGoalDto,
    });
    return this.toDto(user, goal);
  }

  @ApiOperation({ summary: 'remove' })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'The ID of the saving goal to delete',
  })
  @ApiOkResponse({
    description: 'The deleted saving goal',
    type: SavingGoalDto,
  })
  @ApiScopes('budgets:write')
  @Delete(':id')
  async remove(
    @RequestUser() user: UserPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SavingGoalDto> {
    const goal = await this.savingGoalsService.remove({
      userId: user.id,
      id,
    });
    return this.toDto(user, goal);
  }

  private async toDto(user: UserPrincipal, goal: SavingGoal) {
    return SavingGoalDto.fromDomain(goal, await this.findVisibleAccounts(user));
  }

  /** The user's accounts, or null if the caller may not see their balances. */
  private async findVisibleAccounts(user: UserPrincipal) {
    return hasScope(user, 'accounts:read')
      ? await this.savingGoalsService.findUserAccounts(user.id)
      : null;
  }
}
