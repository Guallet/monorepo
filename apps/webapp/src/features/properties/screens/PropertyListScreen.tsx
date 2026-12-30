import { useProperties } from '@guallet/api-react';
import { Button, Stack } from '@mantine/core';
import { IconHome, IconPlus } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/EmptyState/EmptyState';
import { LoadErrorAlert } from '@/components/LoadErrorAlert/LoadErrorAlert';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { isUnavailable } from '@/utils/isUnavailable';
import { PropertyList } from '../components/PropertyList';

export function PropertyListScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const propertiesQuery = useProperties();
  const { properties, isLoading, isRefetching, refetch } = propertiesQuery;
  const hasFailed = isUnavailable(propertiesQuery);
  const owned = properties.filter(({ saleDate }) => saleDate === null);
  const sold = properties.filter(({ saleDate }) => saleDate !== null);
  const addLabel = t('feature.properties.list.add', 'Add property');
  const goToNew = () => navigate({ to: '/properties/new' });

  return (
    <BaseScreen
      isLoading={isLoading}
      title={t('feature.properties.list.title', 'Properties')}
      actions={
        <Button leftSection={<IconPlus size={16} />} onClick={goToNew}>
          {addLabel}
        </Button>
      }
    >
      <Stack gap="lg" mih={240}>
        {hasFailed && (
          <LoadErrorAlert
            message={t(
              'feature.properties.list.error',
              "Couldn't load your properties.",
            )}
            isRetrying={isRefetching}
            onRetry={() => void refetch()}
          />
        )}
        {!isLoading && !hasFailed && properties.length === 0 && (
          <EmptyState
            illustration={<IconHome size={48} strokeWidth={1.5} />}
            title={t(
              'feature.properties.list.empty.title',
              'No properties yet',
            )}
            description={t(
              'feature.properties.list.empty.description',
              'Add your home or any other property to follow its value, link its mortgage and include it in your net worth.',
            )}
            primaryAction={{
              label: addLabel,
              icon: <IconPlus size={16} />,
              onClick: goToNew,
            }}
          />
        )}
        {owned.length > 0 && (
          <PropertyList
            title={t('feature.properties.list.owned', 'Owned')}
            properties={owned}
          />
        )}
        {sold.length > 0 && (
          <PropertyList
            title={t('feature.properties.list.sold', 'Sold')}
            properties={sold}
          />
        )}
      </Stack>
    </BaseScreen>
  );
}
