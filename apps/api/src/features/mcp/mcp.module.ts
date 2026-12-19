import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Account } from 'src/features/accounts/entities/account.entity';
import { BudgetsModule } from 'src/features/budgets/budgets.module';
import { Budget } from 'src/features/budgets/entities/budget.entity';
import { Category } from 'src/features/categories/entities/category.entity';
import { RegularPayment } from 'src/features/regular-payments/entities/regular-payment.entity';
import { SavingGoal } from 'src/features/saving-goals/entities/saving-goal.entity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import { User } from 'src/features/users/entities/user.entity';
import { McpDataController } from './mcp-data.controller';
import { McpAccessTokenVerifier } from './mcp-access-token.verifier';
import { McpDataService } from './mcp-data.service';
import { McpInternalGuard } from './mcp-internal.guard';

/** Internal, read-only data endpoints consumed by the separate MCP app. */
@Module({
  imports: [
    BudgetsModule,
    TypeOrmModule.forFeature([
      User,
      Account,
      Category,
      Transaction,
      Budget,
      SavingGoal,
      RegularPayment,
    ]),
  ],
  controllers: [McpDataController],
  providers: [McpDataService, McpInternalGuard, McpAccessTokenVerifier],
})
export class McpModule {}
