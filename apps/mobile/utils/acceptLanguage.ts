import { getLocales } from 'expo-localization';

/** `Accept-Language` header with all the device's languages, preferred first. */
export const getAcceptLanguage = () =>
  getLocales()
    .map(({ languageTag }) => languageTag)
    .join(', ');
