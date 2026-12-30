import type {
  AccountDto,
  GualletClient,
  PropertyDto,
} from '@guallet/api-client';
import { GualletClientProvider } from '@guallet/api-react';
import { MantineProvider } from '@mantine/core';
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import i18n from 'i18next';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { initReactI18next } from 'react-i18next';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AccountListScreen } from '@/features/accounts/screens/AccountListScreen';
import { DashboardKpis } from '@/features/dashboard/components/DashboardKpis';
import { PropertyForm } from '@/features/properties/components/PropertyForm';
import { PropertyMortgages } from '@/features/properties/components/PropertyMortgages';
import { PropertyListScreen } from '@/features/properties/screens/PropertyListScreen';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => children,
  useNavigate: () => () => undefined,
}));

const gbp = (amount: number) => ({ amount, currency: 'GBP' });
const accounts = [
  {
    id: 'mortgage',
    name: 'Mortgage',
    type: 'mortgage',
    currency: 'GBP',
    balance: gbp(-150000),
  },
] as unknown as AccountDto[];
const properties = [
  {
    id: 'home',
    name: 'Home',
    saleDate: null,
    currentValue: gbp(250000),
    mortgageIds: [],
  },
] as unknown as PropertyDto[];

/** Opens a screen without a connection, with only these lists cached. */
function openOffline(
  screen: ReactNode,
  cached: { accounts?: AccountDto[]; properties?: PropertyDto[] },
) {
  const queryClient = new QueryClient();
  for (const [key, data] of Object.entries(cached)) {
    queryClient.setQueryData([key], data);
  }
  const html = renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <GualletClientProvider client={{} as GualletClient}>
        <MantineProvider>{screen}</MantineProvider>
      </GualletClientProvider>
    </QueryClientProvider>,
  );
  return html.replaceAll('&#x27;', "'");
}

// The components bring the English texts.
beforeAll(async () => {
  await i18n
    .use(initReactI18next)
    .init({ lng: 'en', resources: { en: { translation: {} } } });
});
beforeEach(() => onlineManager.setOnline(false));
afterEach(() => onlineManager.setOnline(true));

describe('the net worth of the dashboard, offline', () => {
  const netWorth = (cached: Parameters<typeof openOffline>[1]) => {
    const html = openOffline(
      <DashboardKpis startDate={null} endDate={null} />,
      cached,
    );
    // The first card.
    return html.slice(html.indexOf('Net worth'), html.indexOf('Income'));
  };

  it.each([
    ['properties', { accounts }],
    ['accounts', { properties }],
  ])('is unavailable without the %s', (_missing, cached) => {
    expect(netWorth(cached)).toContain('Unavailable');
    expect(netWorth(cached)).not.toContain('50,000');
  });

  it('is complete with both lists, also when one is empty', () => {
    expect(netWorth({ accounts, properties })).toContain('£100,000.00');
    expect(netWorth({ accounts, properties: [] })).toContain('-£150,000.00');
    expect(netWorth({ accounts: [], properties })).toContain('£250,000.00');
  });
});

describe('the accounts list, offline', () => {
  const open = (cached: Parameters<typeof openOffline>[1]) =>
    openOffline(<AccountListScreen />, cached);
  const propertiesError = "Couldn't load your properties";
  const accountsError = "Couldn't load your accounts";

  it('warns that the net worth leaves out the properties', () => {
    expect(open({ accounts })).toContain(propertiesError);
    expect(open({ accounts, properties: [] })).not.toContain(propertiesError);
  });

  it('shows no net worth, and an error, without the accounts', () => {
    const missing = open({ properties });
    expect(missing).toContain(accountsError);
    expect(missing).not.toContain('250,000');

    const empty = open({ accounts: [], properties });
    expect(empty).not.toContain(accountsError);
    expect(empty).toContain('250,000');
  });
});

describe('the properties list, offline', () => {
  it('does not take missing properties for none', () => {
    const missing = openOffline(<PropertyListScreen />, {});
    expect(missing).toContain("Couldn't load your properties");
    expect(missing).not.toContain('No properties yet');

    const empty = openOffline(<PropertyListScreen />, { properties: [] });
    expect(empty).toContain('No properties yet');
  });
});

describe('the mortgages of a property, offline', () => {
  const error = "Couldn't load your accounts";

  it('does not take missing accounts for none in the form', () => {
    const form = <PropertyForm onSaved={vi.fn()} onCancel={vi.fn()} />;
    const none = 'You have no free mortgage accounts';

    const missing = openOffline(form, {});
    expect(missing).toContain(error);
    expect(missing).not.toContain(none);

    const empty = openOffline(form, { accounts: [] });
    expect(empty).not.toContain(error);
    expect(empty).toContain(none);
  });

  it('says that the linked ones could not be loaded', () => {
    const [home] = properties;
    const card = (
      <PropertyMortgages property={{ ...home, mortgageIds: ['mortgage'] }} />
    );

    expect(openOffline(card, {})).toContain(error);
    expect(openOffline(card, { accounts })).not.toContain(error);
  });
});
