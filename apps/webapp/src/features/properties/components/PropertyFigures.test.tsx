import type { PropertyDto } from '@guallet/api-client';
import { MantineProvider } from '@mantine/core';
import i18next from 'i18next';
import { renderToStaticMarkup } from 'react-dom/server';
import { initReactI18next } from 'react-i18next';
import { beforeAll, describe, expect, it } from 'vitest';
import { PropertyFigures } from './PropertyFigures';

const gbp = (amount: number) => ({ amount, currency: 'GBP' });

/** The figures of a home worth 100,000 with this debt. */
function renderWithDebt(debt: number) {
  const property = {
    id: 'home',
    currentValue: gbp(100000),
    valuedOn: null,
    saleDate: null,
    salePrice: null,
    purchaseCosts: null,
    gain: null,
    mortgageIds: ['mortgage'],
    mortgageDebt: gbp(debt),
    equity: gbp(100000 - debt),
  } as unknown as PropertyDto;
  return renderToStaticMarkup(
    <MantineProvider>
      <PropertyFigures property={property} />
    </MantineProvider>,
  );
}

/** The opening tag of the element that shows an amount. */
const tagOf = (html: string, amount: string) =>
  html.match(new RegExp(String.raw`<[^<>]*>(?=${amount}<)`))?.[0];

describe('PropertyFigures', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({
      lng: 'en',
      resources: { en: { translation: {} } },
    });
  });

  it('colours the equity only when more is owed than the home is worth', () => {
    const negative = tagOf(renderWithDebt(120000), '-£20,000.00');
    const positive = tagOf(renderWithDebt(40000), '£60,000.00');

    expect(negative).toMatch(/[";]color:/);
    expect(positive).toBeDefined();
    expect(positive).not.toMatch(/[";]color:/);
  });
});
