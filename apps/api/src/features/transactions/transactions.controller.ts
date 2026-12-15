import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Logger,
  BadRequestException,
  Query,
  NotFoundException,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { TransactionDto, TransactionsResultDto } from './dto/transaction.dto';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import {
  ApiQuery,
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiBody,
  ApiParam,
  ApiNoContentResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { transactionsQueryFilterSchema } from './dto/transaction.query';
import type { TransactionsQueryFilter } from './dto/transaction.query';
import { ZodValidationPipe } from 'src/pipes/zodvalidator.pipe';
import { InboxTransactionsResultDto } from './dto/inbox-transaction.dto';

@ApiTags('Transactions')
@Controller('transactions')
export class TransactionsController {
  private readonly logger = new Logger(TransactionsController.name);

  constructor(private readonly transactionsService: TransactionsService) {}

  @ApiOperation({ summary: 'getTransactions' })
  @ApiOkResponse({ type: () => TransactionsResultDto })
  @ApiQuery({
    name: 'page',
    type: Number,
    example: '1',
    description: 'The page to return. Default is 1',
    required: false,
  })
  @ApiQuery({
    name: 'pageSize',
    type: Number,
    example: '50',
    description: 'The number of items to return. Default is 50',
    required: false,
  })
  @ApiQuery({
    name: 'accounts',
    type: String,
    example: 'id1, id2, id3',
    description:
      'The id of the accounts to filter by. Is empty or null, use all accounts. Default is null',
    required: false,
  })
  @ApiQuery({
    name: 'categories',
    type: String,
    example: 'id1,id2,id3',
    description: 'The category ids to filter by, separated by commas',
    required: false,
  })
  @Get()
  async getTransactions(
    @RequestUser() user: UserPrincipal,
    @Query(new ZodValidationPipe(transactionsQueryFilterSchema))
    query: TransactionsQueryFilter,
  ): Promise<TransactionsResultDto> {
    if (!query) {
      throw new BadRequestException('Query Params are not valid');
    }
    const {
      page = 1,
      pageSize = 50,
      startDate,
      endDate,
      accounts,
      categories,
    } = query;

    this.logger.log(`Transaction Query: ${JSON.stringify(query)}`);

    if (!Number.isInteger(+page) || !Number.isInteger(+pageSize)) {
      throw new BadRequestException(
        'Query Params `page` and `pageSize` must be integers greater than 0',
      );
    }

    if (startDate) startDate.setHours(0, 0, 0, 0);
    if (endDate) endDate.setHours(23, 59, 59, 999);

    if (accounts?.every((x) => x === '')) {
      throw new BadRequestException('Query Param `accounts` is not valid');
    }

    const [transactions, total] = await Promise.all([
      this.transactionsService.getUserTransactions({
        userId: user.id,
        page: page,
        pageSize: pageSize,
        accounts: accounts,
        categories: categories,
        startDate: startDate,
        endDate: endDate,
      }),
      this.transactionsService.getUserTransactionsCount({
        userId: user.id,
        filters: {
          accounts: accounts,
          categories: categories,
          startDate: startDate,
          endDate: endDate,
        },
      }),
    ]);

    return TransactionsResultDto.fromDomain({
      transactions: transactions,
      total: total,
      hasMore: total >= page * pageSize,
      query: query,
    });
  }

  @ApiOperation({ summary: 'getUserTransactionInbox' })
  @ApiOkResponse({ type: () => InboxTransactionsResultDto })
  @ApiQuery({
    name: 'page',
    type: Number,
    example: '1',
    description: 'The page to return. Default is 1',
    required: false,
  })
  @ApiQuery({
    name: 'pageSize',
    type: Number,
    example: '50',
    description: 'The number of items to return. Default is 50',
    required: false,
  })
  @Get('/inbox')
  async getUserTransactionInbox(
    @RequestUser() user: UserPrincipal,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 50,
  ): Promise<InboxTransactionsResultDto> {
    //In NestJS, query parameters are typically received as strings, so when you check if they
    // are integers we need to convert them into numbers using the + operator
    const pageNum = +page;
    const pageSizeNum = +pageSize;

    if (!Number.isInteger(pageNum) || !Number.isInteger(pageSizeNum)) {
      this.logger.error(
        `Invalid query params for inbox transactions: page=${page}, pageSize=${pageSize}`,
        {
          page,
          pageSize,
          isPageNum: Number.isInteger(pageNum),
          isPageSizeNum: Number.isInteger(pageSizeNum),
        },
      );
      throw new BadRequestException(
        'Query Params `page` and `pageSize` must be integers',
      );
    }

    if (pageNum <= 0 || pageSizeNum <= 0) {
      throw new BadRequestException(
        'Query Params `page` and `pageSize` must be greater than 0',
      );
    }

    const [transactions, total] = await Promise.all([
      this.transactionsService.getUserTransactionsInbox({
        userId: user.id,
        page: pageNum,
        pageSize: pageSizeNum,
      }),
      this.transactionsService.getUserTransactionsInboxCount({
        userId: user.id,
      }),
    ]);

    return InboxTransactionsResultDto.fromDomain({
      transactions: transactions,
      total: total,
      page: pageNum,
      pageSize: pageSizeNum,
    });
  }

  @ApiOperation({ summary: 'Confirm a transaction inbox item' })
  @ApiNoContentResponse({
    description: 'The transaction was removed from the inbox.',
  })
  @ApiNotFoundResponse({ description: 'Transaction not found.' })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @Post(':id/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  async confirmInboxItem(
    @RequestUser() user: UserPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.transactionsService.confirmUserTransactionInboxItem({
      userId: user.id,
      transactionId: id,
    });
  }

  @ApiOperation({ summary: 'create' })
  @ApiCreatedResponse({ type: () => TransactionDto })
  @ApiBody({ type: () => CreateTransactionDto })
  @Post()
  async create(
    @RequestUser() user: UserPrincipal,
    @Body() createTransactionDto: CreateTransactionDto,
  ): Promise<TransactionDto> {
    const transaction = await this.transactionsService.create({
      userId: user.id,
      dto: createTransactionDto,
    });

    // TODO: Do we want to to update the balance of the account for each transaction?
    // or just based on the user settings?
    return TransactionDto.fromDomain(transaction);
  }

  @ApiOperation({ summary: 'findOne' })
  @ApiOkResponse({ type: () => TransactionDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @Get(':id')
  async findOne(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
  ): Promise<TransactionDto> {
    const transaction = await this.transactionsService.findOne(id);
    if (transaction.account.user_id !== user.id) {
      throw new NotFoundException('Transaction not found');
    }
    return TransactionDto.fromDomain(transaction);
  }

  @ApiOperation({ summary: 'async' })
  @ApiOkResponse({ type: () => TransactionDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: () => UpdateTransactionDto })
  @Patch(':id')
  async async(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
    @Body() updateTransactionDto: UpdateTransactionDto,
  ): Promise<TransactionDto> {
    const transaction = await this.transactionsService.updateUserTransaction({
      dto: updateTransactionDto,
      user_id: user.id,
      transaction_id: id,
    });
    return TransactionDto.fromDomain(transaction);
  }

  @ApiOperation({ summary: 'remove' })
  @ApiOkResponse({ type: () => TransactionDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @Delete(':id')
  async remove(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
  ): Promise<TransactionDto> {
    const transaction = await this.transactionsService.deleteUserTransaction({
      user_id: user.id,
      transaction_id: id,
    });
    return TransactionDto.fromDomain(transaction);
  }
}
