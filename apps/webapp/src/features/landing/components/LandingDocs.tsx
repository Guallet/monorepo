import { Box, Button, Container, Grid, Text, Title } from '@mantine/core';
import { IconArrowUpRight } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { DOCS_URL, EXTERNAL_LINK } from '../links';
import { DocLink } from './DocLink';
import classes from '../Landing.module.css';

export function LandingDocs() {
  const { t } = useTranslation();

  return (
    <Box component="section" id="docs" className={classes.section}>
      <Container size="xl">
        <Grid gap="var(--gu-space-xxl)">
          <Grid.Col span={{ base: 12, md: 4 }}>
            <Title order={2} className={classes.sectionTitle}>
              {t('landing.docs.title', 'Read how it all works')}
            </Title>
            <Text className={classes.lead} mt="md">
              {t(
                'landing.docs.description',
                'Learn to use Guallet, host it yourself, or build on it.',
              )}
            </Text>
            <Button
              component="a"
              href={DOCS_URL}
              {...EXTERNAL_LINK}
              mt="lg"
              size="md"
              variant="light"
              rightSection={
                <IconArrowUpRight size={18} stroke={1.5} aria-hidden />
              }
            >
              docs.guallet.io
            </Button>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 8 }}>
            <Box className={classes.linkGridTwo}>
              <DocLink
                path="/guide/introduction"
                title={t('landing.docs.guide.title', 'User guide')}
                description={t(
                  'landing.docs.guide.description',
                  'Accounts, budgets, goals and reports, explained screen by screen.',
                )}
              />
              <DocLink
                path="/self-hosting/overview"
                title={t('landing.docs.selfHosting.title', 'Self-hosting')}
                description={t(
                  'landing.docs.selfHosting.description',
                  'Run Guallet on your own server, and keep it safe and up to date.',
                )}
              />
              <DocLink
                path="/api/overview"
                title={t('landing.docs.api.title', 'API')}
                description={t(
                  'landing.docs.api.description',
                  'Read and write your data from a script, or build an app others can connect.',
                )}
              />
              <DocLink
                path="/contributing/overview"
                title={t('landing.docs.contributing.title', 'Contributing')}
                description={t(
                  'landing.docs.contributing.description',
                  'Set up the code, learn how it fits together, and add your own feature.',
                )}
              />
            </Box>
          </Grid.Col>
        </Grid>
      </Container>
    </Box>
  );
}
