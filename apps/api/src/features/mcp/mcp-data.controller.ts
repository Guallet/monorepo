import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { ZodValidationPipe } from 'src/pipes/zodvalidator.pipe';
import {
  McpBudgetsQuery,
  McpSummaryQuery,
  McpTransactionsQuery,
  mcpBudgetsQuerySchema,
  mcpSummaryQuerySchema,
  mcpTransactionsQuerySchema,
} from './dto/mcp-data.query';
import {
  McpAccount,
  McpBudget,
  McpCategory,
  McpProfile,
  McpProperty,
  McpRegularPayment,
  McpSavingGoal,
  McpSummary,
  McpTransactionPage,
} from './dto/mcp-data.models';
import { McpDataService } from './mcp-data.service';
import { McpInternalGuard } from './mcp-internal.guard';
import { McpUserId } from './mcp-user.decorator';

/**
 * Read-only data for the separate MCP app. Not a public API: callers
 * authenticate with the shared internal key rather than a user session, so the
 * Better Auth session guard is bypassed and these routes stay out of the
 * OpenAPI contract.
 */
@ApiExcludeController()
@AllowAnonymous()
@UseGuards(McpInternalGuard)
@Controller('internal/mcp')
export class McpDataController {
  constructor(private readonly service: McpDataService) {}

  @Get('profile')
  getProfile(@McpUserId() userId: string): Promise<McpProfile> {
    return this.service.getProfile(userId);
  }

  @Get('accounts')
  getAccounts(@McpUserId() userId: string): Promise<McpAccount[]> {
    return this.service.getAccounts(userId);
  }

  @Get('categories')
  getCategories(@McpUserId() userId: string): Promise<McpCategory[]> {
    return this.service.getCategories(userId);
  }

  @Get('transactions')
  searchTransactions(
    @McpUserId() userId: string,
    @Query(new ZodValidationPipe(mcpTransactionsQuerySchema))
    query: McpTransactionsQuery,
  ): Promise<McpTransactionPage> {
    return this.service.searchTransactions(userId, query);
  }

  @Get('summary')
  getSummary(
    @McpUserId() userId: string,
    @Query(new ZodValidationPipe(mcpSummaryQuerySchema))
    query: McpSummaryQuery,
  ): Promise<McpSummary> {
    return this.service.getSummary(userId, query);
  }

  @Get('budgets')
  getBudgets(
    @McpUserId() userId: string,
    @Query(new ZodValidationPipe(mcpBudgetsQuerySchema))
    query: McpBudgetsQuery,
  ): Promise<McpBudget[]> {
    return this.service.getBudgets(userId, query);
  }

  @Get('saving-goals')
  getSavingGoals(@McpUserId() userId: string): Promise<McpSavingGoal[]> {
    return this.service.getSavingGoals(userId);
  }

  @Get('properties')
  getProperties(@McpUserId() userId: string): Promise<McpProperty[]> {
    return this.service.getProperties(userId);
  }

  @Get('regular-payments')
  getRegularPayments(
    @McpUserId() userId: string,
  ): Promise<McpRegularPayment[]> {
    return this.service.getRegularPayments(userId);
  }
}
