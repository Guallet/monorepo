import { Box, Button, Container, Grid, Text, Title } from '@mantine/core';
import { IconBrandGithub } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@guallet/auth';
import dashboardImage from '../assets/dashboard.webp';
import { EXTERNAL_LINK, GITHUB_URL } from '../links';
import classes from '../Landing.module.css';

export function LandingHero() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();

  return (
    <Box component="section" className={classes.hero}>
      <Container size="xl">
        <Grid gap="xl" align="flex-end" className={classes.rise}>
          <Grid.Col span={{ base: 12, md: 7 }}>
            <Title order={1} className={classes.heroTitle}>
              {t('landing.hero.title', 'Your finances,\nunder control.')}
            </Title>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 5 }}>
            <Text className={classes.lead}>
              {t(
                'landing.hero.subtitle',
                'Guallet is a free, open-source personal finance manager that helps you track spending, set budgets, and reach your financial goals.',
              )}
            </Text>
            <Box mt="lg" className={classes.actions}>
              {isAuthenticated ? (
                <Button component={Link} to="/dashboard" size="lg">
                  {t('landing.hero.goToDashboard', 'Go to dashboard')}
                </Button>
              ) : (
                <Button component={Link} to="/register" size="lg">
                  {t('landing.hero.getStarted', "Get started — it's free")}
                </Button>
              )}
              <Button
                component="a"
                href={GITHUB_URL}
                {...EXTERNAL_LINK}
                size="lg"
                variant="default"
                leftSection={
                  <IconBrandGithub size={20} stroke={1.5} aria-hidden />
                }
              >
                {t('landing.hero.viewOnGithub', 'View on GitHub')}
              </Button>
            </Box>
          </Grid.Col>
        </Grid>

        <Box className={`${classes.stage} ${classes.rise}`}>
          <Box className={classes.shot}>
            <img
              src={dashboardImage}
              width={1800}
              height={1125}
              fetchPriority="high"
              alt={t(
                'landing.hero.screenshotAlt',
                'The Guallet dashboard with net worth, income, spending, a balance trend and budgets',
              )}
            />
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
