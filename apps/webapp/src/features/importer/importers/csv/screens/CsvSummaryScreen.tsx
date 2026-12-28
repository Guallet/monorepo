import {
  AccountDto,
  CategoryDto,
  CsvRowData,
  AccountMapping,
  CategoryMapping,
} from '@guallet/api-client';
import { FieldMappings } from '../models';
import { DEFAULT_ACCOUNT_NAME } from './CsvAccountsScreen';
import { formatDate, parseDate } from '@/utils/dateUtils';
import type { AmountFormat } from '@guallet/money';
import { readCsvAmount } from '../models/csvAmount';
import {
  Stack,
  Title,
  Button,
  LoadingOverlay,
  Accordion,
  Badge,
  Table,
  Text,
  Container,
  Paper,
  Group,
  Alert,
  List,
} from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { useAuth } from '@guallet/auth';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useCsvInfo,
  useCsvMappings,
  useAmountFormat,
  useCsvActions,
  useAccountMappings,
  useCategoriesMappings,
  useCsvAccounts,
  useCsvCategories,
} from '../state/csvState';
import {
  useAccounts,
  useCategories,
  useGualletClient,
  useUserSettings,
} from '@guallet/api-react';
import { CsvStepper } from '../components/CsvStepper';
import { watchImportJob } from '@/features/importer/pendingImportJobs';

export function CsvSummaryScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { userId } = useAuth();
  const gualletClient = useGualletClient();
  const { reset } = useCsvActions();

  const accounts = useCsvAccounts();
  const categories = useCsvCategories();
  const csvData = useCsvInfo();
  const transactions = csvData.data;
  const fieldMappings = useCsvMappings();
  const amountFormat = useAmountFormat();

  // Data
  const accountMappings = useAccountMappings();
  const categoriesMappings = useCategoriesMappings();

  // Note: mapping is performed on demand in preview rendering

  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const importData = async () => {
    try {
      setError(null);
      setIsBusy(true);

      // Prepare account mappings for API
      const apiAccountMappings: Record<string, AccountMapping> = {};
      for (const [key, account] of Object.entries(accountMappings)) {
        if (account) {
          apiAccountMappings[key] = {
            id: account.id,
            name: account.name || key,
            shouldCreate: !account.id, // If no ID, we need to create it
          };
        } else {
          apiAccountMappings[key] = {
            name: key,
            shouldCreate: true,
          };
        }
      }

      // Prepare category mappings for API
      const apiCategoryMappings: Record<string, CategoryMapping> = {};
      for (const [key, category] of Object.entries(categoriesMappings)) {
        if (category) {
          apiCategoryMappings[key] = {
            id: category.id,
            name: category.name || key,
            shouldCreate: !category.id,
          };
        } else if (key) {
          apiCategoryMappings[key] = {
            name: key,
            shouldCreate: true,
          };
        }
      }

      // Call the new bulk import API
      const response = await gualletClient.dataImporter.importData({
        format: 'csv',
        csvData: csvData.data as CsvRowData[],
        fieldMappings,
        amountFormat: amountFormat ?? undefined,
        accountMappings: apiAccountMappings,
        categoryMappings: apiCategoryMappings,
      });

      watchImportJob(response.jobId, userId);
      reset();
      await navigate({
        to: '/importer/csv/status/$jobId',
        params: { jobId: response.jobId },
      });
    } catch (e) {
      console.error(e);
      setError(
        t(
          'screens.importer.csv.summary.error.message',
          'We could not confirm that the import started. Check your transactions before trying again.',
        ),
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <LoadingOverlay
        visible={isBusy}
        zIndex={1000}
        overlayProps={{ radius: 'sm', blur: 2 }}
        loaderProps={{
          children: t(
            'screens.importer.csv.summary.submitting',
            'Submitting your import request...',
          ),
        }}
      />

      <Container size="xl" py="xl">
        <Stack gap="xl">
          <Stack gap="xs">
            <Title order={2}>
              {t('screens.importer.csv.summary.title', 'Review and import')}
            </Title>
            <Text c="dimmed" size="sm">
              {t('screens.importer.csv.summary.description', {
                count: transactions.length,
                defaultValue_one:
                  'Review your data before importing. {{count}} transaction will be processed on the server.',
                defaultValue_other:
                  'Review your data before importing. All {{count}} transactions will be processed on the server.',
              })}
            </Text>
          </Stack>

          <CsvStepper
            activeStep={4}
            onStepClick={(stepIndex) => {
              switch (stepIndex) {
                case 0:
                  navigate({
                    to: '/importer/csv',
                  });
                  break;
                case 1:
                  navigate({
                    to: '/importer/csv/properties',
                  });
                  break;
                case 2:
                  navigate({
                    to: '/importer/csv/accounts',
                  });
                  break;
                case 3:
                  navigate({
                    to: '/importer/csv/categories',
                  });
                  break;
                default:
                  break;
              }
            }}
          />

          {error && (
            <Alert
              color="red"
              title={t(
                'screens.importer.csv.summary.error.title',
                'Import error',
              )}
              withCloseButton
              onClose={() => setError(null)}
            >
              {error}
            </Alert>
          )}

          <Paper shadow="sm" p="md" withBorder>
            <Stack gap="md">
              <Group justify="space-between">
                <Text fw={500}>
                  {t(
                    'screens.importer.csv.summary.summaryTitle',
                    'Import summary',
                  )}
                </Text>
                <Badge size="lg" color="blue">
                  {t('screens.importer.csv.transactionCount', {
                    count: transactions.length,
                    defaultValue_one: '{{count}} transaction',
                    defaultValue_other: '{{count}} transactions',
                  })}
                </Badge>
              </Group>

              <Accordion defaultValue="Transactions" variant="separated">
                <Accordion.Item value="Transactions">
                  <Accordion.Control>
                    <Group>
                      <Text fw={500}>
                        {t(
                          'screens.importer.csv.summary.transactions',
                          'Transactions',
                        )}
                      </Text>
                      <Badge>{csvData.data.length}</Badge>
                    </Group>
                  </Accordion.Control>
                  <Accordion.Panel>
                    <TransactionsContent />
                  </Accordion.Panel>
                </Accordion.Item>

                <Accordion.Item value="Accounts">
                  <Accordion.Control>
                    <Group>
                      <Text fw={500}>
                        {t('screens.importer.csv.summary.accounts', 'Accounts')}
                      </Text>
                      <Badge>{accounts.length || 1}</Badge>
                    </Group>
                  </Accordion.Control>
                  <Accordion.Panel>
                    <AccountsImportedContent />
                  </Accordion.Panel>
                </Accordion.Item>

                <Accordion.Item value="Categories">
                  <Accordion.Control>
                    <Group>
                      <Text fw={500}>
                        {t(
                          'screens.importer.csv.summary.categories',
                          'Categories',
                        )}
                      </Text>
                      <Badge>{categories.length}</Badge>
                    </Group>
                  </Accordion.Control>
                  <Accordion.Panel>
                    {categories.length > 0 ? (
                      <Text size="sm">
                        {t('screens.importer.csv.summary.categoriesMapped', {
                          count: categories.length,
                          defaultValue_one: '{{count}} category will be mapped',
                          defaultValue_other:
                            '{{count}} categories will be mapped',
                        })}
                      </Text>
                    ) : (
                      <Text size="sm" c="dimmed">
                        {t(
                          'screens.importer.csv.summary.noCategories',
                          'No categories to be imported',
                        )}
                      </Text>
                    )}
                  </Accordion.Panel>
                </Accordion.Item>
              </Accordion>
            </Stack>
          </Paper>

          <Paper p="md" withBorder>
            <Stack gap="sm">
              <Text fw={500} size="sm">
                {t(
                  'screens.importer.csv.summary.next.title',
                  'What happens next?',
                )}
              </Text>
              <List size="sm" spacing="xs">
                <List.Item>
                  {t(
                    'screens.importer.csv.summary.next.processing',
                    'Your data will be processed in the background on the server',
                  )}
                </List.Item>
                <List.Item>
                  {t(
                    'screens.importer.csv.summary.next.created',
                    'Accounts and categories will be created as needed',
                  )}
                </List.Item>
                <List.Item>
                  {t(
                    'screens.importer.csv.summary.next.email',
                    "You'll receive an email when the import is complete",
                  )}
                </List.Item>
                <List.Item>
                  {t(
                    'screens.importer.csv.summary.next.continue',
                    'You can continue using the app in the meantime',
                  )}
                </List.Item>
              </List>
            </Stack>
          </Paper>

          <Group justify="space-between">
            <Button
              variant="subtle"
              onClick={() => {
                navigate({
                  to: '/importer/csv/categories',
                });
              }}
            >
              {t('common.back', 'Back')}
            </Button>
            <Button
              size="md"
              onClick={async () => {
                await importData();
              }}
            >
              {t('screens.importer.csv.summary.startButton', 'Start import')}
            </Button>
          </Group>
        </Stack>
      </Container>
    </>
  );
}

function AccountsImportedContent() {
  const { t } = useTranslation();
  const accounts = useCsvAccounts();
  const { accounts: remoteAccounts } = useAccounts();
  const accountMappings = useAccountMappings();

  if (accounts.length === 0) {
    const destinationAccount = remoteAccounts.find(
      (x) => x.id == accountMappings[DEFAULT_ACCOUNT_NAME]?.id,
    );

    return (
      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>
              {t('screens.importer.csv.accounts.csvAccount', 'CSV account')}
            </Table.Th>
            <Table.Th>
              {t('screens.importer.csv.summary.mapsTo', 'Maps to')}
            </Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          <Table.Tr>
            <Table.Td>
              {t('screens.importer.csv.accounts.default', 'Default account')}
            </Table.Td>
            <Table.Td>
              <Badge color="teal" variant="light">
                {destinationAccount?.name ??
                  t('screens.importer.csv.summary.newAccount', 'New account')}
              </Badge>
            </Table.Td>
          </Table.Tr>
        </Table.Tbody>
      </Table>
    );
  }

  return (
    <Table striped highlightOnHover>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>
            {t('screens.importer.csv.accounts.csvAccount', 'CSV account')}
          </Table.Th>
          <Table.Th>
            {t('screens.importer.csv.summary.mapsTo', 'Maps to')}
          </Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {accounts.map((account) => {
          const destinationAccount = remoteAccounts.find(
            (x) => x.id == accountMappings[account]?.id,
          );
          return (
            <Table.Tr key={account}>
              <Table.Td>{account}</Table.Td>
              <Table.Td>
                <Badge color="teal" variant="light">
                  {destinationAccount?.name ??
                    t('screens.importer.csv.summary.newAccount', 'New account')}
                </Badge>
              </Table.Td>
            </Table.Tr>
          );
        })}
      </Table.Tbody>
    </Table>
  );
}

function TransactionsContent() {
  const { t } = useTranslation();
  const csvData = useCsvInfo();
  const fieldMappings = useCsvMappings();
  const amountFormat = useAmountFormat();

  const transactions = csvData.data as CsvRowData[];
  const SAMPLE_ARRAY_SIZE = 10;

  // Account data
  const { accounts: remoteAccounts } = useAccounts();
  const accountMappings = useAccountMappings();

  // Category data
  const { categories: remoteCategories } = useCategories();
  const categoriesMappings = useCategoriesMappings();

  // The API creates the new accounts in the default currency of the user.
  const { settings } = useUserSettings();
  const newAccountCurrency = settings?.currencies.default_currency ?? undefined;

  const invalidAmounts = transactions.filter(
    (row) =>
      readCsvAmount(
        row[fieldMappings.amount],
        amountFormat,
        getDestinationAccount(row, fieldMappings, accountMappings)?.currency ??
          newAccountCurrency,
      ) === null,
  ).length;

  const sampleTransactions = useMemo(() => {
    // Fisher-Yates shuffle algorithm (deterministic with index)
    const arr = [...transactions];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor((i + 1) * 0.5); // Pseudo-random based on index
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0, SAMPLE_ARRAY_SIZE);
  }, [transactions]);

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Text size="sm" fw={500}>
          {t('screens.importer.csv.summary.samplePreview', 'Sample preview')}
        </Text>
        <Text size="xs" c="dimmed">
          {t('screens.importer.csv.preview', {
            count: transactions.length,
            shown: sampleTransactions.length,
            defaultValue_one: 'Showing {{shown}} of {{count}} transaction',
            defaultValue_other: 'Showing {{shown}} of {{count}} transactions',
          })}
        </Text>
      </Group>

      {invalidAmounts > 0 && (
        <Alert color="yellow">
          {t('screens.importer.csv.summary.invalidAmounts', {
            count: invalidAmounts,
            defaultValue_one:
              "{{count}} transaction won't be imported: its amount is not valid or has too many decimals for the currency of its account.",
            defaultValue_other:
              "{{count}} transactions won't be imported: their amounts are not valid or have too many decimals for the currency of their account.",
          })}
        </Alert>
      )}

      <Table striped highlightOnHover withTableBorder>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>
              {t('screens.importer.csv.columns.account', 'Account')}
            </Table.Th>
            <Table.Th>
              {t('screens.importer.csv.columns.date', 'Date')}
            </Table.Th>
            <Table.Th>
              {t('screens.importer.csv.columns.amount', 'Amount')}
            </Table.Th>
            <Table.Th>
              {t('screens.importer.csv.columns.description', 'Description')}
            </Table.Th>
            <Table.Th>
              {t('screens.importer.csv.columns.notes', 'Notes')}
            </Table.Th>
            <Table.Th>
              {t('screens.importer.csv.columns.category', 'Category')}
            </Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {sampleTransactions.map((transaction: CsvRowData, index) => {
            const entry = mapTransaction(
              transaction,
              fieldMappings,
              amountFormat,
              newAccountCurrency,
              accountMappings,
              categoriesMappings,
            );

            const destinationServerAccountName =
              remoteAccounts.find((x) => x.id == entry.destinationAccountId)
                ?.name ??
              t('screens.importer.csv.summary.newAccount', 'New account');

            const destinationServerCategoryName =
              remoteCategories.find((x) => x.id == entry.destinationCategoryId)
                ?.name ??
              t('screens.importer.csv.summary.uncategorised', 'Uncategorised');

            return (
              <Table.Tr
                key={`${entry.sourceAccount}-${entry.date}-${entry.amount}-${index}`}
              >
                <Table.Td>
                  <Badge size="sm" variant="light">
                    {destinationServerAccountName}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{formatDate(entry.date)}</Text>
                </Table.Td>
                <Table.Td>
                  <Text
                    size="sm"
                    fw={500}
                    c={entry.amount === null ? 'red' : undefined}
                  >
                    {entry.amount ??
                      t(
                        'screens.importer.csv.summary.invalidAmount',
                        'Invalid amount',
                      )}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{entry.description}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" c="dimmed">
                    {entry.notes || '-'}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <Badge size="sm" color="gray" variant="light">
                    {destinationServerCategoryName}
                  </Badge>
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

export interface CSVTransaction {
  date: Date;
  /** Null if it can't be imported. */
  amount: number | null;
  description: string;
  notes: string | null;

  sourceAccount: string;
  destinationAccountId: string | null;
  sourceCategory: string | null;
  destinationCategoryId: string | null;
}

/** The account a row goes to, or null or undefined if it is a new one. */
function getDestinationAccount(
  row: CsvRowData,
  mappings: FieldMappings,
  accountMappings: Record<string, AccountDto | null | undefined>,
): AccountDto | null | undefined {
  const accountKey = String(row[mappings.account] ?? DEFAULT_ACCOUNT_NAME);
  return accountMappings[accountKey] ?? accountMappings[DEFAULT_ACCOUNT_NAME];
}

function mapTransaction(
  row: CsvRowData,
  mappings: FieldMappings,
  amountFormat: AmountFormat | null,
  newAccountCurrency: string | undefined,
  accountMappings: Record<string, AccountDto | null | undefined>,
  categoryMappings: Record<string, CategoryDto | null | undefined>,
): CSVTransaction {
  const accountValue = row[mappings.account];
  const dateValue = row[mappings.date];
  const amountValue = row[mappings.amount];
  const descriptionValue = row[mappings.description];
  const notesValue = row[mappings.notes];
  const categoryValue = row[mappings.category];

  const categoryKey = categoryValue == null ? '' : String(categoryValue);

  const destinationAccount = getDestinationAccount(
    row,
    mappings,
    accountMappings,
  );
  const destinationCategory = categoryMappings[categoryKey];

  return {
    date:
      parseDate(String(dateValue ?? new Date().toISOString())) ?? new Date(),
    amount: readCsvAmount(
      amountValue,
      amountFormat,
      destinationAccount?.currency ?? newAccountCurrency,
    ),
    description: String(descriptionValue ?? ''),
    notes: notesValue == null ? null : String(notesValue),

    sourceAccount: accountValue,
    destinationAccountId: destinationAccount?.id,
    sourceCategory: categoryValue,
    destinationCategoryId: destinationCategory?.id,
  } as CSVTransaction;
}
