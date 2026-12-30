import { Box, Card, Group, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { AmountLabel } from '@/components/Amount/AmountLabel';
import classes from '../Landing.module.css';

const EQUITY = 115_500;
const MORTGAGE = 182_500;

export function PropertyPreview() {
  const { t } = useTranslation();

  return (
    <Card>
      <Text className="gu-eyebrow">
        {t('landing.preview.homeValue', 'Home value')}
      </Text>
      <AmountLabel amount={EQUITY + MORTGAGE} currencyCode="GBP" size="xl" />
      <Box className={classes.split} mt="md" mb="xs" aria-hidden>
        <Box component="span" bg="var(--gu-primary)" flex={EQUITY} />
        <Box
          component="span"
          bg="var(--mantine-color-primary-1)"
          flex={MORTGAGE}
        />
      </Box>
      <Group justify="space-between" align="flex-end" wrap="nowrap">
        <Box>
          <Text size="sm" c="dimmed">
            {t('landing.preview.equity', 'Equity')}
          </Text>
          <AmountLabel amount={EQUITY} currencyCode="GBP" size="sm" />
        </Box>
        <Box ta="right">
          <Text size="sm" c="dimmed">
            {t('landing.preview.mortgage', 'Mortgage left')}
          </Text>
          <AmountLabel amount={MORTGAGE} currencyCode="GBP" size="sm" />
        </Box>
      </Group>
    </Card>
  );
}
