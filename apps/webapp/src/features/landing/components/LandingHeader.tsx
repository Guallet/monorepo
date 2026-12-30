import {
  Anchor,
  Box,
  Burger,
  Button,
  Container,
  Group,
  Menu,
  Text,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconArrowUpRight, IconBrandGithub } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@guallet/auth';
import { GualletLogo } from '@/components/GualletLogo/GualletLogo';
import { DOCS_URL, EXTERNAL_LINK, GITHUB_URL } from '../links';
import classes from '../Landing.module.css';

export function LandingHeader() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const [isMenuOpen, menu] = useDisclosure(false);

  const featuresLabel = t('landing.header.features', 'Features');
  const docsLabel = t('landing.header.docs', 'Docs');
  const githubLabel = t('landing.header.github', 'GitHub');
  const loginLabel = t('landing.header.login', 'Log in');

  return (
    <Box component="header" className={classes.header}>
      <Container size="xl">
        <Group h={64} justify="space-between" wrap="nowrap">
          <Group gap="xl" wrap="nowrap">
            <Anchor component={Link} to="/" underline="never" c="inherit">
              <Group gap="xs" wrap="nowrap">
                <GualletLogo size={32} />
                <Text size="lg" fw={700}>
                  Guallet
                </Text>
              </Group>
            </Anchor>

            <Group
              component="nav"
              gap={0}
              visibleFrom="md"
              aria-label={t('landing.header.navigation', 'Main')}
            >
              <Link to="/" hash="features" className={classes.navLink}>
                {featuresLabel}
              </Link>
              <a href={DOCS_URL} {...EXTERNAL_LINK} className={classes.navLink}>
                {docsLabel}
                <IconArrowUpRight size={16} stroke={1.5} aria-hidden />
              </a>
              <a
                href={GITHUB_URL}
                {...EXTERNAL_LINK}
                className={classes.navLink}
              >
                <IconBrandGithub size={18} stroke={1.5} aria-hidden />
                {githubLabel}
              </a>
            </Group>
          </Group>

          <Group gap="xs" wrap="nowrap">
            {isAuthenticated ? (
              <Button component={Link} to="/dashboard" size="md">
                {t('landing.header.goToDashboard', 'Go to dashboard')}
              </Button>
            ) : (
              <>
                <Button
                  renderRoot={(props) => (
                    <Link
                      {...props}
                      to="/login"
                      search={{ redirect: '/dashboard' }}
                    />
                  )}
                  variant="subtle"
                  size="md"
                  visibleFrom="md"
                >
                  {loginLabel}
                </Button>
                <Button component={Link} to="/register" size="md">
                  {t('landing.header.createAccount', 'Create account')}
                </Button>
              </>
            )}

            <Menu
              opened={isMenuOpen}
              onChange={menu.toggle}
              position="bottom-end"
              width={220}
              offset={16}
            >
              <Menu.Target>
                <Burger
                  opened={isMenuOpen}
                  hiddenFrom="md"
                  size="sm"
                  w={40}
                  h={40}
                  aria-label={t('landing.header.menu', 'Menu')}
                />
              </Menu.Target>
              <Menu.Dropdown hiddenFrom="md">
                <Menu.Item component={Link} to="/" hash="features" py="sm">
                  {featuresLabel}
                </Menu.Item>
                <Menu.Item
                  component="a"
                  href={DOCS_URL}
                  {...EXTERNAL_LINK}
                  py="sm"
                >
                  {docsLabel}
                </Menu.Item>
                <Menu.Item
                  component="a"
                  href={GITHUB_URL}
                  {...EXTERNAL_LINK}
                  py="sm"
                >
                  {githubLabel}
                </Menu.Item>
                {!isAuthenticated && (
                  <Menu.Item
                    renderRoot={(props) => (
                      <Link
                        {...props}
                        to="/login"
                        search={{ redirect: '/dashboard' }}
                      />
                    )}
                    py="sm"
                  >
                    {loginLabel}
                  </Menu.Item>
                )}
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </Container>
    </Box>
  );
}
