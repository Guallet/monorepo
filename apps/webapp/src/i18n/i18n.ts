import { BuildConfig } from '@/build.config';
import dayjs from 'dayjs';
import 'dayjs/locale/es';
import i18next from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import HttpBackend from 'i18next-http-backend';
import { initReactI18next } from 'react-i18next';

// For screen readers and for the dates Day.js and Mantine format.
i18next.on('languageChanged', () => {
  const language = i18next.resolvedLanguage ?? i18next.language;
  document.documentElement.lang = language;
  dayjs.locale(language.split('-')[0]);
});

const initPromise = i18next
  .use(LanguageDetector)
  .use(HttpBackend)
  .use(initReactI18next)
  .init({
    debug: !BuildConfig.IS_PRODUCTION,
    supportedLngs: ['en', 'es'],
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
    fallbackLng: {
      default: ['en'],
    },
    fallbackNS: 'translation',
    ns: ['translation'],
    defaultNS: 'translation',
    interpolation: {
      escapeValue: false, // react already safes from xss
    },
    backend: {
      loadPath: '/locales/{{lng}}/translation.json', // Path to load translation files
    },
  });

export { initPromise };
export default i18next;
