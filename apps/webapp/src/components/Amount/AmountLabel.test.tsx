// @vitest-environment jsdom
import { renderScreen } from '@/test/renderScreen';
import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AmountLabel } from './AmountLabel';

it('shows a currency that the money package does not know', async () => {
  await renderScreen(<AmountLabel amount={-12.5} currencyCode="CLF" />, {});

  expect(screen.getByText('-12.5 CLF')).toBeTruthy();
});
