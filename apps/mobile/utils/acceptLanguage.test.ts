import { expect, test, vi } from 'vitest';
import { getLocales } from 'expo-localization';
import { getAcceptLanguage } from './acceptLanguage';

vi.mock('expo-localization', () => ({ getLocales: vi.fn() }));

test('lists all the languages of the device in order', () => {
  vi.mocked(getLocales).mockReturnValue([
    { languageTag: 'ca-ES' },
    { languageTag: 'es-ES' },
  ] as unknown as ReturnType<typeof getLocales>);

  expect(getAcceptLanguage()).toBe('ca-ES, es-ES');
});
