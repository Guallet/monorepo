import { FormPreviewCard } from '@/components/Forms/FormPreviewCard';
import { toFiniteAmount } from '@/components/Forms/toFiniteAmount';
import { useLocale } from '@/i18n/useLocale';
import { CardProps, Text } from '@mantine/core';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { TransactionRow } from './TransactionRow';

interface TransactionPreviewProps extends CardProps {
  accountId: string;
  description: string;
  /** May be a partial draft such as "-" while the user types. */
  amount: number | string;
  currency: string;
  /** Mantine date inputs give `YYYY-MM-DD` strings; saved values are dates. */
  date: Date | string | null;
  categoryId: string | null;
}

/** How the transaction being edited will look in the transaction list. */
export function TransactionPreview({
  accountId,
  description,
  amount,
  currency,
  date,
  categoryId,
  ...props
}: Readonly<TransactionPreviewProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();

  return (
    <FormPreviewCard {...props}>
      <TransactionRow
        px={0}
        py={0}
        transaction={{
          id: 'preview',
          accountId,
          amount: toFiniteAmount(amount),
          currency,
          description:
            description ||
            t('components.transactionPreview.noDescription', 'Description'),
          notes: null,
          categoryId,
        }}
      />
      {date && (
        <Text size="xs" c="dimmed" mt="sm">
          {dayjs(date).toDate().toLocaleDateString(locale, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </Text>
      )}
    </FormPreviewCard>
  );
}
