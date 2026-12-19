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
  ApiBody,
  ApiCreatedResponse,
  ApiParam,
  ApiOkResponse,
  ApiTags,
  ApiOperation,
} from '@nestjs/swagger';
import { SavingGoalDto } from './dto/saving-goal.dto';
import { RequestUser } from 'src/auth/request-user.decorator';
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
    return SavingGoalDto.fromDomain(savingGoal);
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
    return goals.map((x) => SavingGoalDto.fromDomain(x));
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
    return SavingGoalDto.fromDomain(goal);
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
    return SavingGoalDto.fromDomain(goal);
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
    return SavingGoalDto.fromDomain(goal);
  }
}
