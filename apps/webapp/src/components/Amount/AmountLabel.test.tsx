// @vitest-environment jsdom
import { renderScreen } from '@/test/renderScreen';
import { expect, it } from 'vitest';
import { AmountLabel } from './AmountLabel';

it('shows a currency that the money package does not know', async () => {
  await renderScreen(
    <AmountLabel colored amount={12.5} currencyCode="XAU" />,
    {},
  );

  expect(document.body.textContent).toMatch(/\+XAU\s12\.50/);
});
