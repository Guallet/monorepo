import { BaseScreen } from '@/components/Screens/BaseScreen';
import { ApiError } from '@guallet/api-client';
import { useAccounts, useDataExportMutation } from '@guallet/api-react';
import { useTheme } from '@guallet/ui-react';
import {
  Alert,
  Box,
  Button,
  Card,
  Group,
  List,
  Modal,
  MultiSelect,
  Select,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { IconCheck, IconMail } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export function DataExportScreen() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const exportMutation = useDataExportMutation();
  const { accounts } = useAccounts();

  const [dateRange, setDateRange] = useState<[string | null, string | null]>([
    null,
    null,
  ]);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [exportFormat, setExportFormat] = useState<'csv' | 'ofe' | 'json'>(
    'csv',
  );
  const [isModalOpened, setIsModalOpened] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accountOptions = accounts.map((account) => ({
    value: account.id,
    label: account.name,
  }));

  const handleExport = async () => {
    try {
      setError(null);
      await exportMutation.mutateAsync({
        startDate: dateRange[0] ?? undefined,
        endDate: dateRange[1] ?? undefined,
        accounts:
          selectedAccountIds.length > 0 ? selectedAccountIds : undefined,
        format: exportFormat,
      });
      setIsModalOpened(true);
    } catch (e) {
      console.error(e);
      if (e instanceof ApiError && e.status === 429) {
        setError(
          t(
            'screens.dataExport.error.tooManyRequests',
            'Too many exports. Wait a minute and try again.',
          ),
        );
        return;
      }
      setError(`${e}`);
    }
  };

  return (
    <>
      <Modal
        opened={isModalOpened}
        onClose={() => setIsModalOpened(false)}
        closeOnClickOutside
        closeOnEscape
        withCloseButton={false}
        centered
        size="md"
      >
        <Stack align="center" gap="lg" py="md">
          <Box
            style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              backgroundColor: 'var(--mantine-color-green-1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconCheck size={48} color="var(--mantine-color-green-6)" />
          </Box>
          <Stack align="center" gap="xs">
            <Title order={2}>{t('screens.dataExport.modal.title')}</Title>
            <Text c="dimmed" ta="center">
              {t('screens.dataExport.modal.description')}
            </Text>
          </Stack>
          <Alert icon={<IconMail size={16} />} color="blue" w="100%">
            <Stack gap="xs">
              <Text fw={500} size="sm">
                {t('screens.dataExport.modal.emailTitle')}
              </Text>
              <Text size="sm">
                {t('screens.dataExport.modal.emailDescription')}
              </Text>
            </Stack>
          </Alert>
          <Button fullWidth size="md" onClick={() => setIsModalOpened(false)}>
            {t('screens.dataExport.modal.button')}
          </Button>
        </Stack>
      </Modal>

      <BaseScreen title={t('screens.dataExport.title')}>
        <Box maw={600} mx="auto">
          <Stack gap={spacing.md}>
            <Text c="dimmed">{t('screens.dataExport.description')}</Text>

            {error && (
              <Alert
                color="red"
                title={t('screens.dataExport.error.title')}
                withCloseButton
                onClose={() => setError(null)}
              >
                {error}
              </Alert>
            )}

            <Card
              withBorder
              shadow="sm"
              radius="lg"
              p={{ base: 'md', sm: 'lg' }}
            >
              <Stack gap={spacing.md}>
                <Text fw={600} size="sm">
                  {t('screens.dataExport.filters.title')}
                </Text>
                <Text size="sm" c="dimmed">
                  {t('screens.dataExport.filters.description')}
                </Text>
                <DatePickerInput
                  type="range"
                  label={t('screens.dataExport.filters.dateRange.label')}
                  placeholder={t(
                    'screens.dataExport.filters.dateRange.placeholder',
                  )}
                  value={dateRange}
                  onChange={setDateRange}
                  clearable
                  maxDate={new Date()}
                />
                <MultiSelect
                  label={t('screens.dataExport.filters.accounts.label')}
                  placeholder={t(
                    'screens.dataExport.filters.accounts.placeholder',
                  )}
                  data={accountOptions}
                  value={selectedAccountIds}
                  onChange={setSelectedAccountIds}
                  clearable
                  searchable
                />
                <Select
                  label={t('screens.dataExport.filters.format.label')}
                  allowDeselect={false}
                  data={[
                    {
                      value: 'csv',
                      label: t('screens.dataExport.filters.format.csv'),
                    },
                    {
                      value: 'ofe',
                      label: t('screens.dataExport.filters.format.ofe'),
                    },
                    {
                      value: 'json',
                      label: t('screens.dataExport.filters.format.json'),
                    },
                  ]}
                  value={exportFormat}
                  onChange={(value) => {
                    if (
                      value === 'csv' ||
                      value === 'ofe' ||
                      value === 'json'
                    ) {
                      setExportFormat(value);
                    }
                  }}
                />
              </Stack>
            </Card>

            <Card
              withBorder
              shadow="sm"
              radius="lg"
              p={{ base: 'md', sm: 'lg' }}
            >
              <Stack gap="sm">
                <Text fw={600} size="sm">
                  {t('screens.dataExport.info.title')}
                </Text>
                <List size="sm" spacing="xs">
                  <List.Item>{t('screens.dataExport.info.step1')}</List.Item>
                  <List.Item>{t('screens.dataExport.info.step2')}</List.Item>
                  <List.Item>{t('screens.dataExport.info.step3')}</List.Item>
                  <List.Item>{t('screens.dataExport.info.step4')}</List.Item>
                </List>
              </Stack>
            </Card>

            <Stack gap="xs" hiddenFrom="sm">
              <Button
                fullWidth
                size="md"
                onClick={handleExport}
                loading={exportMutation.isPending}
              >
                {t('screens.dataExport.exportButton')}
              </Button>
            </Stack>
            <Group justify="flex-end" visibleFrom="sm">
              <Button
                size="md"
                onClick={handleExport}
                loading={exportMutation.isPending}
              >
                {t('screens.dataExport.exportButton')}
              </Button>
            </Group>
          </Stack>
        </Box>
      </BaseScreen>
    </>
  );
}
