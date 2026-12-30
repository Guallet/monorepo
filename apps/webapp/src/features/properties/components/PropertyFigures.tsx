import type { PropertyDto } from '@guallet/api-client';
import { SimpleGrid, SimpleGridProps } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { AmountLabel } from '@/components/Amount/AmountLabel';
import { StatCard } from '@/features/dashboard/components/StatCard';
import { useLocale } from '@/i18n/useLocale';
import { formatPercentage } from '@/utils/formatPercentage';
import { formatDay } from '../models/propertyDays';
import { gainPercentage, loanToValue, toMoney } from '../models/propertyMoney';

interface PropertyFiguresProps extends Omit<SimpleGridProps, 'property'> {
  property: PropertyDto;
}

/** The headline figures of a property. A sold one has no equity left. */
export function PropertyFigures({
  property,
  ...props
}: Readonly<PropertyFiguresProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const {
    currentValue,
    valuedOn,
    saleDate,
    salePrice,
    gain,
    equity,
    mortgageDebt,
  } = property;
  const gainShare = gainPercentage(property);
  const ltv = loanToValue(property);
  const hasMortgage = property.mortgageIds.length > 0;

  return (
    <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="lg" {...props}>
      {salePrice && saleDate ? (
        <StatCard
          label={t('feature.properties.figures.salePrice', 'Sale price')}
          value={toMoney(salePrice).format()}
          note={t('feature.properties.figures.soldOn', 'Sold on {{date}}', {
            date: formatDay(saleDate, locale),
          })}
        />
      ) : (
        <StatCard
          label={t('feature.properties.figures.value', 'Current value')}
          value={toMoney(currentValue).format()}
          note={
            valuedOn
              ? t('feature.properties.figures.valuedOn', 'Valued on {{date}}', {
                  date: formatDay(valuedOn, locale),
                })
              : t(
                  'feature.properties.figures.fromPurchase',
                  'From the purchase price',
                )
          }
        />
      )}
      {gain && (
        <StatCard
          label={
            saleDate
              ? t('feature.properties.figures.finalGain', 'Final gain')
              : t('feature.properties.figures.gain', 'Gain since purchase')
          }
          value={
            <AmountLabel
              colored
              span
              fz="inherit"
              lh="inherit"
              amount={gain.amount}
              currencyCode={gain.currency}
            />
          }
          delta={
            gainShare === null ? undefined : formatPercentage(gainShare, locale)
          }
          trend={
            gain.amount > 0
              ? 'positive'
              : gain.amount < 0
                ? 'negative'
                : 'neutral'
          }
          note={
            property.purchaseCosts
              ? t(
                  'feature.properties.figures.afterCosts',
                  'After purchase costs',
                )
              : undefined
          }
        />
      )}
      {hasMortgage && equity && mortgageDebt && (
        <StatCard
          label={t('feature.properties.figures.equity', 'Equity')}
          value={
            // A balance, not a change: only money owed is worth a colour.
            <AmountLabel
              colored={equity.amount < 0}
              span
              fz="inherit"
              lh="inherit"
              amount={equity.amount}
              currencyCode={equity.currency}
            />
          }
          note={t(
            'feature.properties.figures.debt',
            '{{amount}} left on mortgages',
            { amount: toMoney(mortgageDebt).format() },
          )}
        />
      )}
      {hasMortgage && !saleDate && !mortgageDebt && (
        <StatCard
          label={t('feature.properties.figures.equity', 'Equity')}
          value="–"
          note={t(
            'feature.properties.figures.debtUnknown',
            'A mortgage is in another currency',
          )}
        />
      )}
      {hasMortgage && equity && ltv !== null && (
        <StatCard
          label={t('feature.properties.figures.loanToValue', 'Loan to value')}
          value={formatPercentage(ltv, locale)}
          note={t(
            'feature.properties.figures.loanToValueNote',
            'Share of the value still owed',
          )}
        />
      )}
    </SimpleGrid>
  );
}
