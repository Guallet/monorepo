import { useAuth } from '@guallet/auth';
import { notifications } from '@mantine/notifications';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export const Route = createFileRoute('/logout')({
  component: LogoutPage,
});

function LogoutPage() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    logout()
      .then(() => {
        navigate({
          to: '/',
        });
      })
      .catch((err) => {
        console.error('Error logging out the user', err);
        notifications.show({
          title: t('screens.logout.error.title', 'Error'),
          message: t(
            'screens.logout.error.message',
            'We could not log you out. Please try again.',
          ),
          color: 'red',
        });
      });
  }, [logout, navigate, t]);

  return (
    <Link to="/">{t('screens.logout.homeLink', 'Go to the main page')}</Link>
  );
}
