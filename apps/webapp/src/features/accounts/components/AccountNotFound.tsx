import { useTranslation } from 'react-i18next';

export function AccountNotFound() {
  const { t } = useTranslation();
  return <h1>{t('feature.accounts.details.notFound', 'Account not found')}</h1>;
}
