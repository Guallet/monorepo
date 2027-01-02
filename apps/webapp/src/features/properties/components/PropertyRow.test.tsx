import type { PropertyDto } from '@guallet/api-client';
import { MantineProvider } from '@mantine/core';
import i18next from 'i18next';
import { renderToStaticMarkup } from 'react-dom/server';
import { initReactI18next } from 'react-i18next';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import en from '../../../../public/locales/en/translation.json';
import es from '../../../../public/locales/es/translation.json';
import { PropertyRow } from './PropertyRow';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/property">{children}</a>
  ),
}));

const gbp = (amount: number) => ({ amount, currency: 'GBP' });

function renderWithEquity(equity: number, saleDate: string | null = null) {
  const property = {
    id: 'home',
    name: 'Home',
    address: null,
    currentValue: gbp(100000),
    saleDate,
    salePrice: saleDate ? gbp(100000) : null,
    mortgageIds: ['mortgage'],
    equity: gbp(equity),
  } as unknown as PropertyDto;
  return renderToStaticMarkup(
    <MantineProvider>
      <PropertyRow property={property} />
    </MantineProvider>,
  );
}

/** The label before an equity amount, and the opening tag of the amount. */
const equityOf = (html: string, amount: string) =>
  html.match(new RegExp(String.raw`>([^<>]+)(<span[^<>]*>)${amount}<`));

describe('PropertyRow', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({
      lng: 'en',
      resources: { en: { translation: en }, es: { translation: es } },
    });
  });

  it.each([
    ['en', 'Equity '],
    ['es', 'Capital propio: '],
  ])('colours only negative equity (%s)', async (language, label) => {
    await i18next.changeLanguage(language);

    const negative = equityOf(renderWithEquity(-20000), '-£20,000.00');
    const positive = equityOf(renderWithEquity(60000), '£60,000.00');

    expect(negative?.[1]).toBe(label);
    expect(negative?.[2]).toMatch(/[";]color:/);
    expect(positive?.[1]).toBe(label);
    expect(positive?.[2]).not.toMatch(/[";]color:/);
  });

  it('shows no equity once sold', async () => {
    await i18next.changeLanguage('en');

    const html = renderWithEquity(60000, '2026-01-31');

    expect(html).toContain('Sold ');
    expect(html).not.toContain('Equity');
  });
});
