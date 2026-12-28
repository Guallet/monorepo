import { describe, expect, it } from 'vitest';
import english from '../../public/locales/en/translation.json';
import spanish from '../../public/locales/es/translation.json';
import { RANGE_LABELS } from '../components/DateRangeButton/rangeLabels';
import { ICON_LABELS } from '../components/IconPicker/iconLabels';
import { TAX_BAND_LABELS } from '../features/salary/models/salary';

type Translations = { [key: string]: string | Translations };

/** Texts that are the same in both languages. Add to it only on purpose. */
const SAME_IN_SPANISH = new Set([
  '%',
  '5. Cookies',
  'API',
  'CSV',
  'Error',
  'Extra',
  'GitHub',
  'JSON',
  'OFE',
  'Total',
]);

function flatten(translations: Translations, prefix = ''): [string, string][] {
  return Object.entries(translations).flatMap(
    ([key, value]): [string, string][] =>
      typeof value === 'string'
        ? [[prefix + key, value]]
        : flatten(value, `${prefix}${key}.`),
  );
}

function placeholders(text: string): string[] {
  return (text.match(/\{\{.*?\}\}/g) ?? []).sort();
}

const englishTexts = new Map(flatten(english));
const spanishTexts = flatten(spanish);

/** Spanish has a plural form, "many", that English doesn't. */
function getEnglish(key: string): string | undefined {
  return (
    englishTexts.get(key) ?? englishTexts.get(key.replace(/_many$/, '_other'))
  );
}

describe('Spanish translations', () => {
  it('have every English key', () => {
    const keys = new Set(spanishTexts.map(([key]) => key));
    expect([...englishTexts.keys()].filter((key) => !keys.has(key))).toEqual(
      [],
    );
  });

  // The key extractor writes the English text, or an empty one, for new keys.
  it('are not empty or left in English', () => {
    const untranslated = spanishTexts.filter(
      ([key, text]) =>
        text === '' || (text === getEnglish(key) && !SAME_IN_SPANISH.has(text)),
    );
    expect(untranslated).toEqual([]);
  });

  it('use the same placeholders as English', () => {
    const different = spanishTexts.filter(
      ([key, text]) =>
        placeholders(text).join() !==
        placeholders(getEnglish(key) ?? '').join(),
    );
    expect(different).toEqual([]);
  });
});

// The key extractor can't find these keys, so it doesn't add them.
describe('labels with keys built from a value', () => {
  it.each([
    ['components.dateRangePicker.presets', RANGE_LABELS],
    ['components.iconPicker.icons', ICON_LABELS],
    ['screens.tools.salary.breakdown.bands', TAX_BAND_LABELS],
  ])('are in the English file under %s', (prefix, labels) => {
    const texts = [...englishTexts]
      .filter(([key]) => key.startsWith(`${prefix}.`))
      .map(([key, text]) => [key.slice(prefix.length + 1), text]);
    expect(Object.fromEntries(texts)).toEqual(labels);
  });
});
