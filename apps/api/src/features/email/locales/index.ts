import type { SupportedLanguage } from 'src/utils/language';
import { en, type EmailTexts } from './en';
import { es } from './es';

export type { EmailTexts } from './en';

export const EMAIL_TEXTS: Record<SupportedLanguage, EmailTexts> = { en, es };
