import { useTranslation } from 'react-i18next';
import { getFormatLocale } from '@/i18n/formatLocale';

export function useLocale() {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;

  return {
    /** For formatting dates and numbers. */
    locale: getFormatLocale(language, navigator.language),
    language,
    setLocale: (lng: string) => i18n.changeLanguage(lng),
  };
}
