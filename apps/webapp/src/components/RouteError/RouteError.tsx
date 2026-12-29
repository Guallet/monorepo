import { Button, Container, Stack, Text, Title } from '@mantine/core';
import { type ErrorComponentProps, useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/** Shown when a route fails and has no error message of its own. */
export function RouteError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  const router = useRouter();

  useEffect(() => {
    console.error('Error loading the page', error);
  }, [error]);

  return (
    <Container py="xl">
      <Stack align="center">
        <Title order={2}>
          {t('components.routeError.title', 'Something went wrong')}
        </Title>
        <Text c="dimmed" ta="center">
          {t(
            'components.routeError.description',
            'We could not load this page. Please try again.',
          )}
        </Text>
        <Button onClick={() => void router.invalidate()}>
          {t('common.retry', 'Retry')}
        </Button>
      </Stack>
    </Container>
  );
}
