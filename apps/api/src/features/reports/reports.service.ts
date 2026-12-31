import { Injectable, Logger } from '@nestjs/common';
import { Between, In, Not, Raw, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Category } from 'src/features/categories/entities/category.entity';
import { Account } from 'src/features/accounts/entities/account.entity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import { sumExact } from 'src/utils/exact-decimal';
import { Currency } from 'src/utils/Money';
import {
  CashflowDataDto,
  CategoryDataRowDto,
} from './cashflow/cashflowData.dto';
import { MonthlyReportQueryDto } from './dto/monthly-report-query.dto';
import { MonthlyReportDto } from './dto/monthly-report.dto';
import { aggregateMonthlyReport, selectedCategoryIds } from './monthly-report';
import { addDecimals } from './decimal-amounts';
import {
  MoneyFlowCategory,
  MoneyFlowReport,
  MoneyFlowReportQuery,
} from './models/money-flow.model';

interface MoneyFlowAggregate {
  currency: string;
  categoryId: string | null;
  moneyIn: string;
  moneyOut: string;
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    @InjectRepository(Category)
    private categoriesRepository: Repository<Category>,
    @InjectRepository(Account)
    private accountsRepository: Repository<Account>,
    @InjectRepository(Transaction)
    private transactionsRepository: Repository<Transaction>,
  ) {}

  async getMonthlyReport({
    userId: user_id,
    query,
  }: {
    userId: string;
    query: MonthlyReportQueryDto;
  }): Promise<MonthlyReportDto> {
    const categories = await this.categoriesRepository.find({
      where: { user_id },
    });
    let categoryIds: string[] | undefined;
    if (query.categories?.length) {
      categoryIds = selectedCategoryIds(categories, query.categories);
      if (categoryIds.length === 0)
        return {
          year: query.year,
          month: query.month,
          currencies: [],
          excludedTransactionCount: 0,
          excludedCurrencies: [],
        };
    }
    const start = new Date(Date.UTC(query.year, query.month - 1, 1));
    const end = new Date(Date.UTC(query.year, query.month, 1));
    const transactions = await this.transactionsRepository.find({
      select: { amount: true, currency: true, categoryId: true },
      where: {
        account: {
          user_id,
          ...(query.accounts?.length && { id: In(query.accounts) }),
        },
        date: Raw((alias) => `${alias} >= :start AND ${alias} < :end`, {
          start,
          end,
        }),
        ...(categoryIds && { categoryId: In(categoryIds) }),
      },
    });
    const unsupportedCurrencies = new Set<string>();
    let excludedTransactionCount = 0;
    const currencies = aggregateMonthlyReport(
      categories,
      transactions,
      (code) => {
        unsupportedCurrencies.add(code);
        excludedTransactionCount += 1;
      },
    );
    if (unsupportedCurrencies.size > 0) {
      this.logger.warn(
        `Monthly report skipped transactions in unsupported currencies: ${[
          ...unsupportedCurrencies,
        ].join(', ')}`,
      );
    }
    return {
      year: query.year,
      month: query.month,
      currencies,
      excludedTransactionCount,
      excludedCurrencies: [...unsupportedCurrencies].sort((a, b) =>
        a.localeCompare(b),
      ),
    };
  }

  async getMoneyFlowReport({
    user_id,
    startDate,
    endDate,
    accounts,
  }: MoneyFlowReportQuery): Promise<MoneyFlowReport> {
    const [transactions, categories] = await Promise.all([
      this.transactionsRepository.find({
        select: { currency: true, categoryId: true, amount: true },
        where: {
          account: {
            user_id,
            ...(accounts?.length ? { id: In(accounts) } : {}),
          },
          amount: Not(0),
          date: Raw(
            (column) =>
              `${column} >= CAST(:startDate AS date) AND ${column} < CAST(:endDate AS date) + INTERVAL '1 day'`,
            { startDate, endDate },
          ),
        },
      }),
      this.categoriesRepository.find({
        where: { user_id },
        select: { id: true, name: true, parentId: true },
      }),
    ]);
    const aggregates = new Map<string, MoneyFlowAggregate>();
    for (const { currency, categoryId, amount } of transactions) {
      const currencyCode = currency.trim().toUpperCase();
      const key = JSON.stringify([currencyCode, categoryId]);
      const aggregate = aggregates.get(key) ?? {
        currency: currencyCode,
        categoryId,
        moneyIn: '0',
        moneyOut: '0',
      };
      const decimal = String(amount);
      if (decimal.startsWith('-')) {
        aggregate.moneyOut = addDecimals(aggregate.moneyOut, decimal.slice(1));
      } else {
        aggregate.moneyIn = addDecimals(aggregate.moneyIn, decimal);
      }
      aggregates.set(key, aggregate);
    }

    const categoriesById = new Map(
      categories.map((category) => [category.id, category]),
    );

    return {
      rows: Array.from(aggregates.values(), ({ categoryId, ...amounts }) => ({
        ...amounts,
        ...getMoneyFlowCategoryPath(categoryId, categoriesById),
      })),
    };
  }

  async getCashFlowReport({
    user_id,
    year,
    accounts,
    categories: categoryIds,
    startDate,
    endDate,
  }: {
    user_id: string;
    year: number;
    accounts?: string[];
    categories?: string[];
    startDate?: Date;
    endDate?: Date;
  }): Promise<CashflowDataDto> {
    const categories = await this.categoriesRepository.find({
      where: {
        user_id: user_id,
      },
    });

    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999);
    const reportStart =
      startDate && startDate > yearStart ? startDate : yearStart;
    const reportEnd = endDate && endDate < yearEnd ? endDate : yearEnd;
    const selectedCategoryIds = categoryIds?.length
      ? getCategoryIdsWithDescendants(
          categoryIds.filter((categoryId) =>
            categories.some((category) => category.id === categoryId),
          ),
          categories,
        )
      : undefined;

    const transactions =
      reportStart <= reportEnd && selectedCategoryIds?.length !== 0
        ? await this.transactionsRepository.find({
            relations: { category: true, account: true },
            where: {
              account: {
                user_id: user_id,
                ...(accounts?.length ? { id: In(accounts) } : {}),
              },
              ...(selectedCategoryIds
                ? { categoryId: In(selectedCategoryIds) }
                : {}),
              date: Between(reportStart, reportEnd),
            },
            order: {
              date: 'ASC',
            },
          })
        : [];

    const dto = new CashflowDataDto();
    dto.year = year;
    dto.totalTransactions = transactions.length;
    dto.data = [...groupByCurrency(transactions)]
      .sort(([left], [right]) => left.localeCompare(right))
      .flatMap(([currency, currencyTransactions]) =>
        getCurrencyRows(currency, categories, currencyTransactions),
      );

    return dto;
  }
}

function getMoneyFlowCategoryPath(
  id: string | null,
  categories: Map<string, Category>,
): {
  category: MoneyFlowCategory | null;
  subcategory: MoneyFlowCategory | null;
} {
  let current = id ? categories.get(id) : undefined;
  if (!current) return { category: null, subcategory: null };

  const visited = new Set([current.id]);
  let child: Category | undefined;
  while (current.parentId) {
    const parent = categories.get(current.parentId);
    if (!parent || visited.has(parent.id)) break;

    visited.add(parent.id);
    child = current;
    current = parent;
  }

  return {
    category: { id: current.id, name: current.name },
    subcategory: child ? { id: child.id, name: child.name } : null,
  };
}

function getCategoryIdsWithDescendants(
  categoryIds: string[],
  categories: Category[],
): string[] {
  const selectedIds = new Set(categoryIds);
  let addedDescendant = true;

  while (addedDescendant) {
    addedDescendant = false;
    for (const category of categories) {
      if (
        category.parentId &&
        selectedIds.has(category.parentId) &&
        !selectedIds.has(category.id)
      ) {
        selectedIds.add(category.id);
        addedDescendant = true;
      }
    }
  }

  return [...selectedIds];
}

function groupByCurrency(
  transactions: Transaction[],
): Map<string, Transaction[]> {
  const groups = new Map<string, Transaction[]>();
  for (const transaction of transactions) {
    const currency = transaction.currency.trim().toUpperCase();
    const group = groups.get(currency);
    if (group) group.push(transaction);
    else groups.set(currency, [transaction]);
  }
  return groups;
}

/** The rows of the transactions of one currency, which can be added up. */
function getCurrencyRows(
  currency: string,
  categories: Category[],
  transactions: Transaction[],
): CategoryDataRowDto[] {
  const decimals = getDecimalPlaces(currency);
  const inCategory = (id: string | null) =>
    transactions.filter((transaction) => transaction.categoryId === id);
  const getAmounts = (rowTransactions: Transaction[]) => ({
    totalTransactions: rowTransactions.length,
    values: getMonthlyTotals(rowTransactions, decimals),
  });

  const rows = categories
    .filter((category) => category.parentId === null)
    .map((category): CategoryDataRowDto => {
      const subcategories = categories
        .filter((candidate) => candidate.parentId === category.id)
        .map(({ id, name }) => ({ id, name, transactions: inCategory(id) }));

      return {
        currency,
        categoryId: category.id,
        categoryName: category.name,
        isParent: true,
        ...getAmounts([
          ...inCategory(category.id),
          ...subcategories.flatMap((subcategory) => subcategory.transactions),
        ]),
        subcategories: subcategories.map((subcategory) => ({
          categoryId: subcategory.id,
          categoryName: subcategory.name,
          ...getAmounts(subcategory.transactions),
        })),
      };
    });

  // The transactions without category go at the end.
  return [
    ...rows,
    {
      currency,
      categoryId: null,
      categoryName: 'Untagged',
      isParent: true,
      ...getAmounts(inCategory(null)),
      subcategories: [],
    },
  ];
}

function getDecimalPlaces(currency: string): number {
  try {
    return Currency.fromISOCode(currency).decimalPlaces;
  } catch {
    // Synced transactions can have a code this app doesn't know.
    return 2;
  }
}

/** The total of each month, from January to December. */
function getMonthlyTotals(
  transactions: Transaction[],
  decimals: number,
): string[] {
  const months = Array.from({ length: 12 }, (): number[] => []);
  for (const { date, amount } of transactions) {
    months[new Date(date).getMonth()].push(amount);
  }
  return months.map((amounts) => sumExact(amounts, decimals));
}
