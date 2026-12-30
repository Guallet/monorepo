import { Box, Button, Container, Stack, Text, Title } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import classes from '../Landing.module.css';

export function LandingCta() {
  const { t } = useTranslation();

  return (
    <Box component="section" className={classes.section} bg="var(--gu-page)">
      <Container size="md">
        <Stack align="center" gap="lg" ta="center">
          <Title order={2} className={classes.sectionTitle}>
            {t('landing.cta.title', 'Ready to take control of your finances?')}
          </Title>
          <Text className={classes.lead}>
            {t(
              'landing.cta.subtitle',
              'Your financial data stays yours. Export it or close your account at any time.',
            )}
          </Text>
          <Button component={Link} to="/register" size="lg">
            {t('landing.cta.button', 'Create your free account')}
          </Button>
        </Stack>
      </Container>
    </Box>
  );
}
