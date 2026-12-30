import type { AccountDto, GualletClient } from '@guallet/api-client';
import { GualletClientProvider } from '@guallet/api-react';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AccountCardsPicker } from './AccountCardsPicker';

const account = (id: string, currency: string) =>
  ({
    id,
    name: id,
    type: 'mortgage',
    currency,
    balance: { amount: -1, currency },
  }) as unknown as AccountDto;

/** How many cards can't be ticked while the account in euros is. */
function countDisabled(allowMixedCurrencies?: boolean) {
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <GualletClientProvider client={{} as GualletClient}>
        <MantineProvider>
          <AccountCardsPicker
            accounts={[account('euros', 'EUR'), account('pounds', 'GBP')]}
            value={['euros']}
            onChange={() => undefined}
            allowMixedCurrencies={allowMixedCurrencies}
          />
        </MantineProvider>
      </GualletClientProvider>
    </QueryClientProvider>,
  );
  return html.match(/<button[^>]*\sdisabled=""/g)?.length ?? 0;
}

describe('AccountCardsPicker', () => {
  it('disables the accounts in another currency than the ticked one', () => {
    expect(countDisabled()).toBe(1);
  });

  it('leaves them enabled if currencies can be mixed', () => {
    expect(countDisabled(true)).toBe(0);
  });
});
