import {
  Anchor,
  Box,
  Button,
  Container,
  Grid,
  Text,
  Title,
} from '@mantine/core';
import { IconBrandGithub } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { DOCS_URL, EXTERNAL_LINK, GITHUB_URL } from '../links';
import classes from '../Landing.module.css';

/** The steps of the docs site's Docker guide. Keep both in step. */
const SETUP_COMMANDS = [
  `git clone ${GITHUB_URL}.git guallet`,
  'cd guallet',
  'cp database.env.sample database.env',
  'cp api.env.sample api.env',
  'cp webapp.env.sample webapp.env',
  'docker compose --env-file webapp.env up -d --build',
];

export function LandingOpenSource() {
  const { t } = useTranslation();

  return (
    <Box component="section">
      <Container size="xl">
        <Box className={classes.openSource}>
          <Grid gap="var(--gu-space-xxl)" align="center">
            <Grid.Col span={{ base: 12, md: 6 }}>
              <Title order={2} className={classes.sectionTitle}>
                {t('landing.openSource.title', 'Open source and free forever')}
              </Title>
              <Text size="lg" mt="lg" className={classes.onDark}>
                {t(
                  'landing.openSource.description',
                  'Guallet is 100% open source under the Apache 2.0 licence. Inspect the code, contribute improvements, or self-host it on your own infrastructure.',
                )}
              </Text>
              <Box mt="xl" className={classes.actions}>
                <Button
                  component="a"
                  href={GITHUB_URL}
                  {...EXTERNAL_LINK}
                  size="lg"
                  variant="white"
                  leftSection={
                    <IconBrandGithub size={20} stroke={1.5} aria-hidden />
                  }
                >
                  {t('landing.openSource.viewOnGithub', 'View on GitHub')}
                </Button>
                <Button
                  component="a"
                  href={`${DOCS_URL}/self-hosting/overview`}
                  {...EXTERNAL_LINK}
                  size="lg"
                  variant="outline"
                  color="white"
                >
                  {t('landing.openSource.selfHost', 'Self-hosting guide')}
                </Button>
              </Box>
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              <pre
                className={classes.terminal}
                // Lets keyboard users scroll the long lines.
                tabIndex={0}
                role="region"
                aria-label={t(
                  'landing.openSource.commands',
                  'Commands to run Guallet with Docker',
                )}
              >
                {SETUP_COMMANDS.map((command) => (
                  <code key={command}>{command}</code>
                ))}
              </pre>
              <Text size="sm" mt="md" className={classes.onDark}>
                {t(
                  'landing.openSource.secretsNote',
                  'Set your passwords and secrets in the three files before the last command.',
                )}{' '}
                <Anchor
                  href={`${DOCS_URL}/self-hosting/docker`}
                  {...EXTERNAL_LINK}
                  inherit
                  c="white"
                  underline="always"
                >
                  {t('landing.openSource.dockerGuide', 'Read the Docker guide')}
                </Anchor>
              </Text>
            </Grid.Col>
          </Grid>
        </Box>
      </Container>
    </Box>
  );
}
