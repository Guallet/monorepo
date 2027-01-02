import {
  Button,
  List,
  Select,
  rem,
  Stack,
  Table,
  Text,
  ThemeIcon,
  Container,
  Title,
  Paper,
  Group,
  Alert,
  Badge,
} from '@mantine/core';
import { FieldMappings } from '../models';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useCsvInfo,
  useCsvFields,
  useCsvMappings,
  useAmountFormat,
  useCsvActions,
} from '../state/csvState';
import { IconExclamationCircle, IconAlertCircle } from '@tabler/icons-react';
import { isDate } from '@/utils/dateUtils';
import { AMOUNT_FORMATS, type AmountFormat } from '@guallet/money';
import { findAmountIssue } from '../models/csvAmount';
import { CsvStepper } from '../components/CsvStepper';

const SAMPLE_ARRAY_SIZE = 10;
// Not a valid CSV header the user would expect to map, so it can stand for no
// column. Only its label is translated.
const EMPTY_MAP_FIELD_VALUE = "Don't map";
const DETECT_AMOUNT_FORMAT = 'detect';

export function CsvPropertiesScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const csvData = useCsvInfo();
  const csvFields = useCsvFields();
  const availableFields = [
    {
      value: EMPTY_MAP_FIELD_VALUE,
      label: t('screens.importer.csv.fields.dontMap', "Don't map"),
    },
    ...csvFields.map((field) => ({ value: field, label: field })),
  ];
  const selectColumn = t(
    'screens.importer.csv.fields.selectColumn',
    'Select column',
  );
  const mappings = useCsvMappings();
  const amountFormat = useAmountFormat();
  const { setCsvMappings, setAmountFormat } = useCsvActions();

  const sampleData = csvData.data.slice(0, SAMPLE_ARRAY_SIZE);

  const [isValidDateField, setIsValidDateField] = useState(true);
  const amountIssue = mappings.amount
    ? findAmountIssue(
        // oxlint-disable-next-line typescript/no-explicit-any
        csvData.data.map((row: any) => row[mappings.amount]),
        amountFormat,
        SAMPLE_ARRAY_SIZE,
      )
    : null;

  const canContinue =
    mappings.date !== '' &&
    mappings.amount !== '' &&
    mappings.description !== '' &&
    isValidDateField &&
    amountIssue === null;

  return (
    <Container size="xl" py="xl">
      <Stack gap="xl">
        <Stack gap="xs">
          <Title order={2}>
            {t('screens.importer.csv.fields.title', 'Map CSV fields')}
          </Title>
          <Text c="dimmed" size="sm">
            {t(
              'screens.importer.csv.fields.description',
              'Match your CSV columns to transaction fields. Required fields are marked with *.',
            )}
          </Text>
        </Stack>

        <CsvStepper
          activeStep={1}
          onStepClick={(stepIndex) => {
            if (stepIndex === 0) {
              navigate({
                to: '/importer/csv',
              });
            }
          }}
        />

        {(!isValidDateField || amountIssue) && (
          <Alert
            icon={<IconAlertCircle size={16} />}
            title={t(
              'screens.importer.csv.fields.errors.title',
              'Validation issues',
            )}
            color="red"
          >
            <List
              icon={
                <ThemeIcon color="red" size={20} radius="xl">
                  <IconExclamationCircle
                    style={{ width: rem(12), height: rem(12) }}
                  />
                </ThemeIcon>
              }
            >
              {!isValidDateField && (
                <List.Item>
                  {t(
                    'screens.importer.csv.fields.errors.date',
                    "The selected DATE field doesn't follow a valid date pattern",
                  )}
                </List.Item>
              )}
              {amountIssue === 'invalid' && (
                <List.Item>
                  {t(
                    'screens.importer.csv.fields.errors.amount',
                    'The selected AMOUNT field is not a number',
                  )}
                </List.Item>
              )}
              {amountIssue === 'ambiguous' && (
                <List.Item>
                  {t(
                    'screens.importer.csv.fields.errors.ambiguousAmount',
                    'Some amounts can be read in more than one way. Choose the amount format of your file.',
                  )}
                </List.Item>
              )}
            </List>
          </Alert>
        )}

        <Paper shadow="sm" p="md" withBorder>
          <Stack gap="md">
            <Group justify="space-between">
              <Text fw={500}>
                {t('screens.importer.csv.fields.mappings', 'Field mappings')}
              </Text>
              <Badge color="blue">
                {t('screens.importer.csv.transactionCount', {
                  count: csvData.data.length,
                  defaultValue_one: '{{count}} transaction',
                  defaultValue_other: '{{count}} transactions',
                })}
              </Badge>
            </Group>

            <Select
              label={t(
                'screens.importer.csv.fields.amountFormat.label',
                'Amount format',
              )}
              description={t(
                'screens.importer.csv.fields.amountFormat.description',
                'How your file writes decimals and thousands',
              )}
              data={[
                {
                  value: DETECT_AMOUNT_FORMAT,
                  label: t(
                    'screens.importer.csv.fields.amountFormat.detect',
                    'Detect automatically',
                  ),
                },
                ...AMOUNT_FORMATS.map((format) => ({
                  value: format,
                  label: format,
                })),
              ]}
              value={amountFormat ?? DETECT_AMOUNT_FORMAT}
              onChange={(value) =>
                setAmountFormat(
                  value === DETECT_AMOUNT_FORMAT
                    ? null
                    : (value as AmountFormat | null),
                )
              }
              allowDeselect={false}
              error={amountIssue === 'ambiguous'}
              maw={320}
            />

            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>
                    {t('screens.importer.csv.columns.account', 'Account')}{' '}
                    <Text component="span" c="red">
                      *
                    </Text>
                  </Table.Th>
                  <Table.Th>
                    {t('screens.importer.csv.columns.date', 'Date')}{' '}
                    <Text component="span" c="red">
                      *
                    </Text>
                  </Table.Th>
                  <Table.Th>
                    {t('screens.importer.csv.columns.amount', 'Amount')}{' '}
                    <Text component="span" c="red">
                      *
                    </Text>
                  </Table.Th>
                  <Table.Th>
                    {t(
                      'screens.importer.csv.columns.description',
                      'Description',
                    )}{' '}
                    <Text component="span" c="red">
                      *
                    </Text>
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
                <Table.Tr>
                  <Table.Td>
                    <Select
                      placeholder={selectColumn}
                      data={availableFields}
                      aria-label={t(
                        'screens.importer.csv.columns.account',
                        'Account',
                      )}
                      value={mappings.account || EMPTY_MAP_FIELD_VALUE}
                      onChange={(value) => {
                        const fieldValue =
                          value === EMPTY_MAP_FIELD_VALUE ? '' : value;
                        setCsvMappings({
                          ...mappings,
                          account: fieldValue ?? '',
                        });
                      }}
                      searchable
                      clearable
                    />
                  </Table.Td>
                  <Table.Td>
                    <Select
                      placeholder={selectColumn}
                      data={availableFields}
                      aria-label={t(
                        'screens.importer.csv.columns.date',
                        'Date',
                      )}
                      value={mappings.date || EMPTY_MAP_FIELD_VALUE}
                      onChange={(value) => {
                        const fieldValue =
                          value === EMPTY_MAP_FIELD_VALUE ? '' : value;
                        setCsvMappings({
                          ...mappings,
                          date: fieldValue ?? '',
                        });

                        const testDates = sampleData.map(
                          // oxlint-disable-next-line typescript/no-explicit-any
                          (x: any) => x[fieldValue || ''],
                        );
                        const isValid =
                          fieldValue === '' ||
                          testDates.every((input) => isDate(input));
                        setIsValidDateField(isValid);
                      }}
                      searchable
                      error={!isValidDateField}
                    />
                  </Table.Td>
                  <Table.Td>
                    <Select
                      placeholder={selectColumn}
                      data={availableFields}
                      aria-label={t(
                        'screens.importer.csv.columns.amount',
                        'Amount',
                      )}
                      value={mappings.amount || EMPTY_MAP_FIELD_VALUE}
                      onChange={(value) => {
                        const fieldValue =
                          value === EMPTY_MAP_FIELD_VALUE ? '' : value;
                        setCsvMappings({
                          ...mappings,
                          amount: fieldValue ?? '',
                        });
                      }}
                      searchable
                      error={amountIssue !== null}
                    />
                  </Table.Td>
                  <Table.Td>
                    <Select
                      placeholder={selectColumn}
                      data={availableFields}
                      aria-label={t(
                        'screens.importer.csv.columns.description',
                        'Description',
                      )}
                      value={mappings.description || EMPTY_MAP_FIELD_VALUE}
                      onChange={(value) => {
                        const fieldValue =
                          value === EMPTY_MAP_FIELD_VALUE ? '' : value;
                        setCsvMappings({
                          ...mappings,
                          description: fieldValue ?? '',
                        });
                      }}
                      searchable
                      clearable
                    />
                  </Table.Td>
                  <Table.Td>
                    <Select
                      placeholder={selectColumn}
                      data={availableFields}
                      aria-label={t(
                        'screens.importer.csv.columns.notes',
                        'Notes',
                      )}
                      value={mappings.notes || EMPTY_MAP_FIELD_VALUE}
                      onChange={(value) => {
                        const fieldValue =
                          value === EMPTY_MAP_FIELD_VALUE ? '' : value;
                        setCsvMappings({
                          ...mappings,
                          notes: fieldValue ?? '',
                        });
                      }}
                      searchable
                      clearable
                    />
                  </Table.Td>
                  <Table.Td>
                    <Select
                      placeholder={selectColumn}
                      data={availableFields}
                      aria-label={t(
                        'screens.importer.csv.columns.category',
                        'Category',
                      )}
                      value={mappings.category || EMPTY_MAP_FIELD_VALUE}
                      onChange={(value) => {
                        const fieldValue =
                          value === EMPTY_MAP_FIELD_VALUE ? '' : value;
                        setCsvMappings({
                          ...mappings,
                          category: fieldValue ?? '',
                        });
                      }}
                      searchable
                      clearable
                    />
                  </Table.Td>
                </Table.Tr>
                {sampleData.map((x, index) => (
                  <RowElement key={index} mappings={mappings} element={x} />
                ))}
              </Table.Tbody>
            </Table>

            <Text size="xs" c="dimmed">
              {t('screens.importer.csv.preview', {
                count: csvData.data.length,
                shown: sampleData.length,
                defaultValue_one: 'Showing {{shown}} of {{count}} transaction',
                defaultValue_other:
                  'Showing {{shown}} of {{count}} transactions',
              })}
            </Text>
          </Stack>
        </Paper>

        <Group justify="flex-end">
          <Button
            onClick={() => {
              navigate({
                to: '/importer/csv/accounts',
              });
            }}
            disabled={!canContinue}
          >
            {t(
              'screens.importer.csv.fields.continueButton',
              'Continue to accounts',
            )}
          </Button>
        </Group>
      </Stack>
    </Container>
  );
}

interface RowElementProps {
  mappings: FieldMappings;
  // oxlint-disable-next-line typescript/no-explicit-any
  element: any;
}
function RowElement({ mappings, element }: Readonly<RowElementProps>) {
  return (
    <Table.Tr>
      <Table.Td>{element[mappings.account] || '-'}</Table.Td>
      <Table.Td>{element[mappings.date] || '-'}</Table.Td>
      <Table.Td>{element[mappings.amount] || '-'}</Table.Td>
      <Table.Td>{element[mappings.description] || '-'}</Table.Td>
      <Table.Td>{element[mappings.notes] || '-'}</Table.Td>
      <Table.Td>{element[mappings.category] || '-'}</Table.Td>
    </Table.Tr>
  );
}
