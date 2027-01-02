import {
  Stack,
  Table,
  Select,
  Button,
  Container,
  Title,
  Text,
  Paper,
  Group,
  Badge,
  Alert,
} from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import {
  useAccountMappings,
  useCsvAccounts,
  useCsvActions,
} from '../state/csvState';
import { useAccounts } from '@guallet/api-react';
import { IconInfoCircle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_ACCOUNT_KEY } from '../models/csvAccount';
import { CsvStepper } from '../components/CsvStepper';

export function CsvAccountsScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { accounts: remoteAccounts } = useAccounts();
  const availableAccounts = [null, ...remoteAccounts];
  const csvAccounts = useCsvAccounts();
  const mappings = useAccountMappings();
  const { setAccountMappings } = useCsvActions();

  return (
    <Container size="xl" py="xl">
      <Stack gap="xl">
        <Stack gap="xs">
          <Title order={2}>
            {t('screens.importer.csv.accounts.title', 'Map accounts')}
          </Title>
          <Text c="dimmed" size="sm">
            {t(
              'screens.importer.csv.accounts.description',
              'Map your CSV accounts to existing accounts or create new ones.',
            )}
          </Text>
        </Stack>

        <CsvStepper
          activeStep={2}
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
            }
          }}
        />

        <Alert
          icon={<IconInfoCircle size={16} />}
          title={t(
            'screens.importer.csv.accounts.hint.title',
            'Account mapping',
          )}
          color="blue"
        >
          <Text size="sm">
            {t(
              'screens.importer.csv.accounts.hint.description',
              'Select an existing account or choose "Create new account". All transactions will be imported to the mapped accounts.',
            )}
          </Text>
        </Alert>

        <Paper shadow="sm" p="md" withBorder>
          <Stack gap="md">
            <Group justify="space-between">
              <Text fw={500}>
                {t(
                  'screens.importer.csv.accounts.mappings',
                  'Account mappings',
                )}
              </Text>
              <Badge color="blue">
                {t('screens.importer.csv.accounts.count', {
                  count: csvAccounts.length,
                  defaultValue_one: '{{count}} account',
                  defaultValue_other: '{{count}} accounts',
                })}
              </Badge>
            </Group>

            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>
                    {t(
                      'screens.importer.csv.accounts.csvAccount',
                      'CSV account',
                    )}
                  </Table.Th>
                  <Table.Th>
                    {t('screens.importer.csv.accounts.mapTo', 'Map to account')}
                  </Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {csvAccounts.map((x) => {
                  return (
                    <Table.Tr key={x}>
                      <Table.Td>
                        <Text fw={500}>
                          {x === DEFAULT_ACCOUNT_KEY
                            ? t(
                                'screens.importer.csv.accounts.default',
                                'Default account',
                              )
                            : x}
                        </Text>
                        {x === DEFAULT_ACCOUNT_KEY && (
                          <Text size="xs" c="dimmed">
                            {csvAccounts.length === 1
                              ? t(
                                  'screens.importer.csv.accounts.allTransactions',
                                  'All transactions',
                                )
                              : t(
                                  'screens.importer.csv.accounts.withoutAccount',
                                  'Transactions without an account',
                                )}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Select
                          searchable
                          aria-label={t(
                            'screens.importer.csv.accounts.selectLabel',
                            'Guallet account for {{name}}',
                            {
                              name:
                                x === DEFAULT_ACCOUNT_KEY
                                  ? t(
                                      'screens.importer.csv.accounts.default',
                                      'Default account',
                                    )
                                  : x,
                            },
                          )}
                          placeholder={t(
                            'screens.importer.csv.accounts.placeholder',
                            'Select or create an account',
                          )}
                          data={availableAccounts.map((acc) => ({
                            value: acc?.id ?? '',
                            label:
                              acc?.name ??
                              t(
                                'screens.importer.csv.accounts.createNew',
                                'Create new account',
                              ),
                          }))}
                          onChange={(value) => {
                            const updatedMappings = { ...mappings };
                            updatedMappings[x] = remoteAccounts.find(
                              (acc) => acc.id === value,
                            );
                            setAccountMappings(updatedMappings);
                          }}
                        />
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Stack>
        </Paper>

        <Group justify="space-between">
          <Button
            variant="subtle"
            onClick={() => {
              navigate({
                to: '/importer/csv/properties',
              });
            }}
          >
            {t('common.back', 'Back')}
          </Button>
          <Button
            onClick={() => {
              navigate({
                to: '/importer/csv/categories',
              });
            }}
          >
            {t(
              'screens.importer.csv.accounts.continueButton',
              'Continue to categories',
            )}
          </Button>
        </Group>
      </Stack>
    </Container>
  );
}
