import { Injectable, Logger } from '@nestjs/common';
import { Between, In, Not, Raw, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Category } from 'src/features/categories/entities/category.entity';
import { Account } from 'src/features/accounts/entities/account.entity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import {
  CashflowDataDto,
  CategoryDataRowDto,
  SubCategoryDataRow,
} from './cashflow/cashflowData.dto';
import { MonthlyReportQueryDto } from './dto/monthly-report-query.dto';
import { MonthlyReportDto } from './dto/monthly-report.dto';
import { aggregateMonthlyReport, selectedCategoryIds } from './monthly-report';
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

  async getMonthlyReport(
    user_id: string,
    query: MonthlyReportQueryDto,
  ): Promise<MonthlyReportDto> {
    const categories = await this.categoriesRepository.find({
      where: { user_id },
    });
    let categoryIds: string[] | undefined;
    if (query.categories?.length) {
      categoryIds = selectedCategoryIds(categories, query.categories);
      if (categoryIds.length === 0)
        return { year: query.year, month: query.month, currencies: [] };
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
    const currencies = aggregateMonthlyReport(
      categories,
      transactions,
      (code) => unsupportedCurrencies.add(code),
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
        aggregate.moneyOut = addUnsignedDecimals(
          aggregate.moneyOut,
          decimal.slice(1),
        );
      } else {
        aggregate.moneyIn = addUnsignedDecimals(aggregate.moneyIn, decimal);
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
    dto.data = categories
      .filter((c) => c.parentId === null)
      .map((category) => {
        const row = new CategoryDataRowDto();
        row.categoryId = category.id;
        row.categoryName = category.name;
        row.isParent = category.parentId === null;

        const categoryTransactions = transactions.filter((t) => {
          return t.categoryId === category.id;
        });

        const subcategoriesTransactions = transactions.filter((t) => {
          return (
            t.category !== null &&
            t.category.parentId !== null &&
            t.category.parentId === category.id
          );
        });

        const allTransactions = [
          ...categoryTransactions,
          ...subcategoriesTransactions,
        ];

        row.totalTransactions = allTransactions.length;

        const newData = [
          getTotalMonthly(allTransactions, 0),
          getTotalMonthly(allTransactions, 1),
          getTotalMonthly(allTransactions, 2),
          getTotalMonthly(allTransactions, 3),
          getTotalMonthly(allTransactions, 4),
          getTotalMonthly(allTransactions, 5),
          getTotalMonthly(allTransactions, 6),
          getTotalMonthly(allTransactions, 7),
          getTotalMonthly(allTransactions, 8),
          getTotalMonthly(allTransactions, 9),
          getTotalMonthly(allTransactions, 10),
          getTotalMonthly(allTransactions, 11),
        ];

        row.values = newData;

        row.subcategories = getSubCategoryRows(
          category.id,
          categories,
          transactions,
        );

        return row;
      });

    // Add the transactions without category at the end
    const untaggedTransactions = transactions.filter(
      (t) => t.categoryId === null,
    );
    dto.data.push({
      categoryId: null,
      categoryName: 'Untagged',
      isParent: true,
      totalTransactions: transactions.filter((t) => t.categoryId === null)
        .length,
      values: [
        getTotalMonthly(untaggedTransactions, 0),
        getTotalMonthly(untaggedTransactions, 1),
        getTotalMonthly(untaggedTransactions, 2),
        getTotalMonthly(untaggedTransactions, 3),
        getTotalMonthly(untaggedTransactions, 4),
        getTotalMonthly(untaggedTransactions, 5),
        getTotalMonthly(untaggedTransactions, 6),
        getTotalMonthly(untaggedTransactions, 7),
        getTotalMonthly(untaggedTransactions, 8),
        getTotalMonthly(untaggedTransactions, 9),
        getTotalMonthly(untaggedTransactions, 10),
        getTotalMonthly(untaggedTransactions, 11),
      ],
      subcategories: [],
    });

    return dto;
  }
}

// PostgreSQL returns numeric amounts as decimal strings. Align their fractional
// digits before adding so the report preserves the stored precision.
function addUnsignedDecimals(left: string, right: string): string {
  const [leftWhole, leftFraction = ''] = left.split('.');
  const [rightWhole, rightFraction = ''] = right.split('.');
  const scale = Math.max(leftFraction.length, rightFraction.length);
  const sum =
    BigInt(leftWhole + leftFraction.padEnd(scale, '0')) +
    BigInt(rightWhole + rightFraction.padEnd(scale, '0'));
  if (scale === 0) return sum.toString();

  const digits = sum.toString().padStart(scale + 1, '0');
  return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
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

function getTotalMonthly(
  transactions: Transaction[],
  monthNumber: number,
): string {
  const validTransactions = transactions.filter((t) => {
    const date = new Date(t.date);
    const month = date.getMonth();
    return month === monthNumber;
  });

  const total = validTransactions.reduce((sum, t) => {
    return sum + Number(t.amount);
  }, 0);

  return total.toFixed(2);
}

function getSubCategoryRows(
  parentId: string,
  categories: Category[],
  transactions: Transaction[],
): SubCategoryDataRow[] {
  const subcategories = categories.filter((c) => {
    return c.parentId === parentId;
  });

  const rows = subcategories.map((subcategory) => {
    const row = new SubCategoryDataRow();

    const validTransactions = transactions.filter((t) => {
      return t.categoryId === subcategory.id;
    });

    row.categoryId = subcategory.id;
    row.categoryName = subcategory.name;
    row.totalTransactions = validTransactions.length;
    row.values = [
      getTotalMonthly(validTransactions, 0),
      getTotalMonthly(validTransactions, 1),
      getTotalMonthly(validTransactions, 2),
      getTotalMonthly(validTransactions, 3),
      getTotalMonthly(validTransactions, 4),
      getTotalMonthly(validTransactions, 5),
      getTotalMonthly(validTransactions, 6),
      getTotalMonthly(validTransactions, 7),
      getTotalMonthly(validTransactions, 8),
      getTotalMonthly(validTransactions, 9),
      getTotalMonthly(validTransactions, 10),
      getTotalMonthly(validTransactions, 11),
    ];
    return row;
  });

  return rows;
}
