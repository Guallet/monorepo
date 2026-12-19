import { BankProvider } from '@guallet/api-client';
import { FormScreen } from '@/components/Forms/FormScreen';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AddAccountWizard } from '../components/AddAccountWizard/AddAccountWizard';

export function AddAccountScreen({
  initialProvider,
}: Readonly<{ initialProvider?: BankProvider }>) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <FormScreen
      eyebrow={t('feature.accounts.eyebrow', 'Accounts')}
      title={t('feature.accounts.add.title', 'New account')}
      description={t(
        'feature.accounts.add.description',
        'Connect a bank to sync transactions, or track an account by hand.',
      )}
      onClose={() => navigate({ to: '/accounts' })}
    >
      <AddAccountWizard
        initialProvider={initialProvider}
        onDone={() => navigate({ to: '/accounts' })}
      />
    </FormScreen>
  );
}
