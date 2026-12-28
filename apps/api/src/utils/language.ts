/** Languages the API can write to users in. Keep in step with the webapp's. */
export const SUPPORTED_LANGUAGES = ['en', 'es'] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

/** Matches a language tag, ignoring its region: `es-MX` is Spanish. */
const toSupportedLanguage = (tag: string): SupportedLanguage | undefined => {
  const base = tag.trim().toLowerCase().split('-')[0];
  return SUPPORTED_LANGUAGES.find((language) => language === base);
};

/** The supported language an `Accept-Language` header prefers, if any. */
export const parseAcceptLanguage = (
  header: string | null | undefined,
): SupportedLanguage | undefined => {
  const accepted = (header ?? '')
    .split(',')
    .map((entry) => {
      const [tag, ...parameters] = entry.split(';');
      const quality = parameters
        .map((parameter) => parameter.trim())
        .find((parameter) => parameter.startsWith('q='));
      return {
        language: toSupportedLanguage(tag),
        quality: quality ? Number(quality.slice(2)) : 1,
      };
    })
    .filter(({ quality }) => quality > 0)
    // The sort is stable, so equal qualities keep the header's order.
    .sort((a, b) => b.quality - a.quality);
  return accepted.find(({ language }) => language)?.language;
};
