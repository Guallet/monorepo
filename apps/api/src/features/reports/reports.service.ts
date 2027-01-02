import { Injectable, Logger } from '@nestjs/common';
import { Between, In, Repository } from 'typeorm';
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

  async getMoneyFlowReport({
    user_id,
    startDate,
    endDate,
    accounts,
  }: MoneyFlowReportQuery): Promise<MoneyFlowReport> {
    const query = this.transactionsRepository
      .createQueryBuilder('transaction')
      .innerJoin('transaction.account', 'account')
      .select('UPPER(TRIM(transaction.currency))', 'currency')
      .addSelect('transaction.categoryId', 'categoryId')
      // As text, which keeps every decimal that is stored.
      .addSelect(
        'COALESCE(SUM(transaction.amount) FILTER (WHERE transaction.amount > 0), 0)::text',
        'moneyIn',
      )
      .addSelect(
        'COALESCE(-SUM(transaction.amount) FILTER (WHERE transaction.amount < 0), 0)::text',
        'moneyOut',
      )
      .where('account.user_id = :user_id', { user_id })
      .andWhere('transaction.amount <> 0')
      .andWhere('transaction.date >= CAST(:startDate AS date)', { startDate })
      .andWhere(
        "transaction.date < CAST(:endDate AS date) + INTERVAL '1 day'",
        { endDate },
      )
      .groupBy('UPPER(TRIM(transaction.currency))')
      .addGroupBy('transaction.categoryId');
    if (accounts?.length) {
      query.andWhere('account.id IN (:...accounts)', { accounts });
    }

    const [aggregates, categories] = await Promise.all([
      query.getRawMany<MoneyFlowAggregate>(),
      this.categoriesRepository.find({
        where: { user_id },
        select: { id: true, name: true, parentId: true },
      }),
    ]);

    const categoriesById = new Map(
      categories.map((category) => [category.id, category]),
    );

    return {
      rows: aggregates.map(({ categoryId, ...amounts }) => ({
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
