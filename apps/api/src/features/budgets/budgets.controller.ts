import { ApiScopes } from 'src/auth/api-scopes.decorator';
import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Logger,
  Query,
  Post,
  Body,
  Patch,
  HttpCode,
  Delete,
  HttpStatus,
} from '@nestjs/common';
import { BudgetsService } from './budgets.service';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiQuery,
  ApiParam,
  ApiCreatedResponse,
  ApiBody,
} from '@nestjs/swagger';
import { BudgetDto } from './dto/budget.dto';
import { TransactionDto } from '../transactions/dto/transaction.dto';

@Controller('budgets')
@ApiTags('Budgets')
export class BudgetsController {
  private readonly logger = new Logger(BudgetsController.name);

  // Budgets only work with monthly ranges. The public API uses one-based
  // months (January = 1), while JavaScript Date uses zero-based months.
  private readonly defaultMonth: number;
  private readonly defaultYear: number;

  constructor(private readonly budgetsService: BudgetsService) {
    // By default, the dates are just the current month
    const today = new Date();
    this.defaultMonth = today.getMonth() + 1;
    this.defaultYear = today.getFullYear();
  }

  private resolveDateRange(month?: number, year?: number) {
    if (
      month !== undefined &&
      (!Number.isInteger(month) || month < 1 || month > 12)
    ) {
      throw new BadRequestException('month must be an integer from 1 to 12');
    }

    return {
      month: month ?? this.defaultMonth,
      year: year ?? this.defaultYear,
    };
  }

  @ApiOperation({ summary: 'findAll' })
  @ApiOkResponse({ type: () => BudgetDto, isArray: true })
  @ApiQuery({
    description: 'One-based month number (January = 1)',
    name: 'month',
    type: Number,
    required: false,
  })
  @ApiQuery({ name: 'year', type: Number, required: false })
  @ApiScopes('budgets:read')
  @Get()
  async findAll(
    @RequestUser() user: UserPrincipal,
    @Query('month') month?: number,
    @Query('year') year?: number,
  ): Promise<BudgetDto[]> {
    const dateRange = this.resolveDateRange(month, year);
    const budgets = await this.budgetsService.findAllForUser(user.id);

    this.logger.debug(`Found ${budgets.length} budgets for user ${user.id}`);
    const result: BudgetDto[] = [];
    for (const budget of budgets) {
      const spent = await this.budgetsService.getMonthlySpending({
        userId: user.id,
        budgetId: budget.id,
        dateRange,
      });
      result.push(BudgetDto.fromDomain(budget, spent));
    }
    return result;
  }

  @ApiOperation({ summary: 'findOne' })
  @ApiOkResponse({ type: () => BudgetDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiQuery({
    description: 'One-based month number (January = 1)',
    name: 'month',
    type: Number,
    required: false,
  })
  @ApiQuery({ name: 'year', type: Number, required: false })
  @ApiScopes('budgets:read')
  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @RequestUser() user: UserPrincipal,
    @Query('month') month?: number,
    @Query('year') year?: number,
  ): Promise<BudgetDto> {
    const dateRange = this.resolveDateRange(month, year);
    const budget = await this.budgetsService.findOneForUser({
      id: id,
      userId: user.id,
    });
    const spent = await this.budgetsService.getMonthlySpending({
      userId: user.id,
      budgetId: id,
      dateRange,
    });
    return BudgetDto.fromDomain(budget, spent);
  }

  @ApiOperation({ summary: 'getBudgetTransactions' })
  @ApiOkResponse({ type: () => TransactionDto, isArray: true })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiQuery({
    description: 'One-based month number (January = 1)',
    name: 'month',
    type: Number,
    required: false,
  })
  @ApiQuery({ name: 'year', type: Number, required: false })
  @ApiScopes('budgets:read', 'transactions:read')
  @Get(':id/transactions')
  async getBudgetTransactions(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
    @Query('month') month?: number,
    @Query('year') year?: number,
  ): Promise<TransactionDto[]> {
    const dateRange = this.resolveDateRange(month, year);
    const transactions = await this.budgetsService.getBudgetTransactions({
      userId: user.id,
      budgetId: id,
      dateRange,
    });

    return transactions.map((x) => TransactionDto.fromDomain(x));
  }

  @ApiOperation({ summary: 'create' })
  @ApiCreatedResponse({ type: () => BudgetDto })
  @ApiBody({ type: () => CreateBudgetDto })
  @ApiScopes('budgets:write')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createBudgetDto: CreateBudgetDto,
    @RequestUser() user: UserPrincipal,
  ): Promise<BudgetDto> {
    const budget = await this.budgetsService.createBudgetForUser({
      userId: user.id,
      createBudgetDto,
    });
    const spent = await this.budgetsService.getMonthlySpending({
      userId: user.id,
      budgetId: budget.id,
      dateRange: {
        month: this.defaultMonth,
        year: this.defaultYear,
      },
    });
    return BudgetDto.fromDomain(budget, spent);
  }

  @ApiOperation({ summary: 'update' })
  @ApiOkResponse({ type: () => BudgetDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: () => UpdateBudgetDto })
  @ApiScopes('budgets:write')
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateBudgetDto: UpdateBudgetDto,
    @RequestUser() user: UserPrincipal,
  ): Promise<BudgetDto> {
    const budget = await this.budgetsService.updateBudgetForUser({
      userId: user.id,
      budgetId: id,
      updateBudgetDto,
    });
    const spent = await this.budgetsService.getMonthlySpending({
      userId: user.id,
      budgetId: budget.id,
      dateRange: {
        month: this.defaultMonth,
        year: this.defaultYear,
      },
    });
    return BudgetDto.fromDomain(budget, spent);
  }

  @ApiOperation({ summary: 'delete' })
  @ApiOkResponse({ type: () => BudgetDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiScopes('budgets:write')
  @Delete(':id')
  async delete(
    @Param('id') id: string,
    @RequestUser() user: UserPrincipal,
  ): Promise<BudgetDto> {
    const budget = await this.budgetsService.deleteBudgetForUser({
      userId: user.id,
      budgetId: id,
    });
    // No need to get the final spent amount as this has been deleted
    console.log('Budget deleted', budget);
    return BudgetDto.fromDomain(budget, 0);
  }
}
