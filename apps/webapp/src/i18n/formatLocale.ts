/**
 * The locale for dates and numbers shown next to translated text. Follows the
 * app's language, and the browser's region when it is for the same language:
 * English on an `en-GB` browser gives `en-GB`, Spanish on it gives `es`.
 */
export function getFormatLocale(
  language: string,
  browserLocale: string,
): string {
  const base = (tag: string) => tag.toLowerCase().split('-')[0];
  return base(browserLocale) === base(language) ? browserLocale : language;
}
