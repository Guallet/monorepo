import { BaseScreen } from '@/components/Screens/BaseScreen';
import { Button, Card, Stack, Text } from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function DataImporterHomeScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <BaseScreen title={t('screens.importer.home.title', 'Import data')}>
      <Stack>
        <Text>
          {t('screens.importer.home.selectImporter', 'Select your importer')}
        </Text>
        <ImporterCard
          name={t('screens.importer.home.csv.name', 'CSV importer')}
          description={t(
            'screens.importer.home.csv.description',
            'Import your transactions from a CSV file',
          )}
          onClick={() => {
            navigate({ to: '/importer/csv' });
          }}
        />
      </Stack>
    </BaseScreen>
  );
}

interface ImporterCardProps {
  name: string;
  description?: string;
  onClick: () => void;
}
function ImporterCard({
  name,
  description,
  onClick,
}: Readonly<ImporterCardProps>) {
  const { t } = useTranslation();
  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Text fw={500}>{name}</Text>
      {description && <Text>{description}</Text>}
      <Button color="blue" fullWidth mt="md" radius="md" onClick={onClick}>
        {t('screens.importer.home.importButton', 'Import')}
      </Button>
    </Card>
  );
}
