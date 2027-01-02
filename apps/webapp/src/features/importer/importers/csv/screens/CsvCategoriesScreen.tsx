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
} from '@mantine/core';
import { useNavigate, Navigate } from '@tanstack/react-router';
import {
  useCategoriesMappings,
  useCsvCategories,
  useCsvActions,
} from '../state/csvState';
import { useCategories } from '@guallet/api-react';
import { useTranslation } from 'react-i18next';
import { CsvStepper } from '../components/CsvStepper';

export function CsvCategoriesScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { categories: remoteCategories } = useCategories();
  const csvCategories = useCsvCategories();
  const mappings = useCategoriesMappings();
  const { setCategoriesMappings } = useCsvActions();

  // If there are no categories values, just skip this step as we don't need to map anything
  // They will be left as "untagged"
  if (csvCategories.length === 0) {
    return <Navigate to="/importer/csv/summary" />;
  }

  return (
    <Container size="xl" py="xl">
      <Stack gap="xl">
        <Stack gap="xs">
          <Title order={2}>
            {t('screens.importer.csv.categories.title', 'Map categories')}
          </Title>
          <Text c="dimmed" size="sm">
            {t(
              'screens.importer.csv.categories.description',
              'Map your CSV categories to existing categories or leave them uncategorised.',
            )}
          </Text>
        </Stack>

        <CsvStepper
          size="sm"
          activeStep={3}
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
              default:
                break;
            }
          }}
        />

        <Paper shadow="sm" p="md" withBorder>
          <Stack gap="md">
            <Group justify="space-between">
              <Text fw={500}>
                {t(
                  'screens.importer.csv.categories.mappings',
                  'Category mappings',
                )}
              </Text>
              <Badge color="blue">
                {t('screens.importer.csv.categories.count', {
                  count: csvCategories.length,
                  defaultValue_one: '{{count}} category',
                  defaultValue_other: '{{count}} categories',
                })}
              </Badge>
            </Group>

            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>
                    {t(
                      'screens.importer.csv.categories.csvCategory',
                      'CSV category',
                    )}
                  </Table.Th>
                  <Table.Th>
                    {t(
                      'screens.importer.csv.categories.mapTo',
                      'Map to category',
                    )}
                  </Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {csvCategories.map((categoryName: string, index: number) => {
                  return (
                    <Table.Tr key={categoryName + index}>
                      <Table.Td>
                        <Text fw={500}>{categoryName}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Select
                          searchable
                          aria-label={t(
                            'screens.importer.csv.categories.selectLabel',
                            'Guallet category for {{name}}',
                            { name: categoryName },
                          )}
                          clearable
                          placeholder={t(
                            'screens.importer.csv.categories.placeholder',
                            'Leave uncategorised',
                          )}
                          data={remoteCategories.map((x) => {
                            return { value: x.id, label: x.name };
                          })}
                          onChange={(value) => {
                            setCategoriesMappings({
                              ...mappings,
                              [categoryName]: remoteCategories.find(
                                (x) => x.id === value,
                              ),
                            });
                          }}
                        />
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>

            <Text size="xs" c="dimmed">
              {t(
                'screens.importer.csv.categories.tip',
                'Tip: leave categories unmapped if you want to categorise the transactions later',
              )}
            </Text>
          </Stack>
        </Paper>

        <Group justify="space-between">
          <Button
            variant="subtle"
            onClick={() => {
              navigate({
                to: '/importer/csv/accounts',
              });
            }}
          >
            {t('common.back', 'Back')}
          </Button>
          <Button
            onClick={() => {
              navigate({
                to: '/importer/csv/summary',
              });
            }}
          >
            {t(
              'screens.importer.csv.categories.continueButton',
              'Continue to review',
            )}
          </Button>
        </Group>
      </Stack>
    </Container>
  );
}
