import { Anchor, Box, Container, Group, Text } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { GualletLogo } from '@/components/GualletLogo/GualletLogo';
import { DOCS_URL, EXTERNAL_LINK, GITHUB_URL } from '../links';
import classes from '../Landing.module.css';

export function LandingFooter() {
  const { t } = useTranslation();
  const linkProps = {
    size: 'sm',
    c: 'dimmed',
    className: classes.footerLink,
  } as const;

  return (
    <Box component="footer" className={classes.footer}>
      <Container size="xl">
        <Group justify="space-between" gap="lg">
          <Group gap="xs">
            <GualletLogo size={28} />
            <Text size="sm" c="dimmed">
              {t(
                'landing.footer.copyright',
                '© {{year}} Guallet. Open source.',
                {
                  year: new Date().getFullYear(),
                },
              )}
            </Text>
          </Group>

          <Group gap="0 var(--gu-space-lg)">
            <Anchor href={DOCS_URL} {...EXTERNAL_LINK} {...linkProps}>
              {t('landing.footer.docs', 'Documentation')}
            </Anchor>
            <Anchor href={GITHUB_URL} {...EXTERNAL_LINK} {...linkProps}>
              {t('landing.footer.github', 'GitHub')}
            </Anchor>
            <Anchor component={Link} to="/terms" {...linkProps}>
              {t('landing.footer.terms', 'Terms & Conditions')}
            </Anchor>
            <Anchor component={Link} to="/privacy" {...linkProps}>
              {t('landing.footer.privacy', 'Privacy Policy')}
            </Anchor>
          </Group>
        </Group>
      </Container>
    </Box>
  );
}
