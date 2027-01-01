import type { GualletClient } from '@guallet/api-client';
import { GualletClientProvider } from '@guallet/api-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ElementType, ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Text: 'text',
  View: 'view',
  StyleSheet: {
    create: (styles: unknown) => styles,
    absoluteFill: {},
    hairlineWidth: 1,
  },
}));
vi.mock('expo-image', () => ({ Image: 'image' }));
vi.mock('@guallet/luna-mobile/icons', () => ({
  BuildingBankIcon: 'bank-icon',
  CategoryIcon: 'category-icon',
}));
vi.mock('../../../../packages/guallet-luna-mobile/src/theme', async () => {
  const { DefaultTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme/DefaultTheme');
  return { useTheme: () => DefaultTheme };
});
vi.mock('@guallet/luna-mobile', async () => {
  const { useTheme } =
    await import('../../../../packages/guallet-luna-mobile/src/theme');
  const avatar =
    await import('../../../../packages/guallet-luna-mobile/src/components/Avatar');
  return { ...avatar, useTheme };
});

import { AccountAvatar, InstitutionAvatar, InstitutionLogo } from '.';

const api = { accounts: { get: vi.fn() }, institutions: { get: vi.fn() } };
const account = { id: 'a1', name: 'Joint Bills Account', institutionId: 'i1' };
const bank = { id: 'i1', name: 'Monzo', image_src: 'https://logo.test/m.png' };

/** Mocked host components are string tags that React Native types do not list. */
const host = (name: string) => name as unknown as ElementType;
let renderer: ReactTestRenderer;
let queryClient: QueryClient;

const render = (element: ReactElement) =>
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider client={api as unknown as GualletClient}>
          {element}
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
const until = (assertion: () => void) =>
  vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve));
    });
    assertion();
  });
const avatar = () => renderer.root.findAllByType(host('view'))[0].props;
const label = () => avatar().accessibilityLabel;
const flat = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...[style].flat(9).filter(Boolean));
const images = () => renderer.root.findAllByType(host('image'));
const texts = () =>
  renderer.root.findAllByType(host('text')).map((node) => node.props.children);

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  api.accounts.get.mockReset().mockResolvedValue(account);
  api.institutions.get.mockReset().mockResolvedValue(bank);
});
afterEach(() => {
  act(() => renderer.unmount());
  queryClient.clear();
});

describe('AccountAvatar', () => {
  it('shows the logo of the institution and says both names', async () => {
    render(<AccountAvatar accountId="a1" size={58} />);
    await until(() => expect(images()).toHaveLength(1));
    expect(images()[0].props).toMatchObject({
      source: { uri: bank.image_src },
      contentFit: 'contain',
    });
    expect(label()).toBe('Joint Bills Account, Monzo');
    expect(flat(avatar().style)).toMatchObject({ width: 58, height: 58 });
  });

  it('shows initials with the same colours for the same name', async () => {
    api.accounts.get.mockResolvedValue({ ...account, institutionId: null });
    render(<AccountAvatar accountId="a1" />);
    await until(() => expect(texts()).toEqual(['JB']));
    const { backgroundColor, borderWidth } = flat(avatar().style);
    expect(backgroundColor).toMatch(/^hsl/);
    expect(borderWidth).toBe(1);
    act(() => renderer.unmount());

    render(<AccountAvatar accountId="a1" style={{ margin: 4 }} />);
    expect(texts()).toEqual(['JB']);
    expect(flat(avatar().style)).toMatchObject({ backgroundColor, margin: 4 });
    expect(label()).toBe('Joint Bills Account');
  });

  it('shows the initials when the logo fails', async () => {
    render(<AccountAvatar accountId="a1" />);
    await until(() => expect(images()).toHaveLength(1));
    act(() => images()[0].props.onError());
    expect(images()).toHaveLength(0);
    expect(texts()).toEqual(['JB']);
  });

  it('shows a placeholder without the account', async () => {
    api.accounts.get.mockRejectedValue(new Error('Not found'));
    render(<AccountAvatar accountId="a1" />);
    expect(label()).toBe('Account');
    await until(() => expect(queryClient.isFetching()).toBe(0));
    expect(label()).toBe('Account');
    expect(texts()).toEqual([]);
    expect(images()).toHaveLength(0);
  });
});

describe.each([
  ['InstitutionAvatar', InstitutionAvatar, 1],
  ['InstitutionLogo', InstitutionLogo, 0],
])('%s', (_name, Component, icons) => {
  const bankIcons = () => renderer.root.findAllByType(host('bank-icon'));

  it('shows the logo and the name of the institution', async () => {
    render(<Component institutionId="i1" />);
    await until(() => expect(images()).toHaveLength(1));
    expect(label()).toBe('Monzo');
    expect(bankIcons()).toHaveLength(0);
  });

  it('keeps an accessible fallback for a blank institution name', async () => {
    api.institutions.get.mockResolvedValue({ ...bank, name: '   ' });
    render(<Component institutionId="i1" />);
    await until(() => expect(images()).toHaveLength(1));
    expect(label()).toBe('Institution');
  });

  it('has a fallback without a logo', async () => {
    api.institutions.get.mockResolvedValue({ ...bank, image_src: null });
    render(<Component institutionId="i1" size="lg" />);
    expect(bankIcons()).toHaveLength(icons);
    await until(() => expect(label()).toBe('Monzo'));
    expect(bankIcons()).toHaveLength(icons);
    expect(images()).toHaveLength(0);
    expect(flat(avatar().style).width).toBe(48);
  });

  it('passes the label and the styles of the caller', () => {
    render(
      <Component
        institutionId="i1"
        accessibilityLabel="Your bank"
        radius={3}
        style={{ margin: 4 }}
      />,
    );
    expect(label()).toBe('Your bank');
    expect(flat(avatar().style)).toMatchObject({ borderRadius: 3, margin: 4 });
  });
});
