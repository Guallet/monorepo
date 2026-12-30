import { Title, Text, Button, Container, Group } from '@mantine/core';
import classes from './PageNotFound.module.css';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export default function PageNotFound() {
  const { t } = useTranslation();

  return (
    <Container className={classes.root}>
      <div className={classes.label}>404</div>
      <Title className={classes.title}>
        {t('components.pageNotFound.title', 'You have found a secret place.')}
      </Title>
      <Text c="dimmed" size="lg" ta="center" className={classes.description}>
        {t(
          'components.pageNotFound.description',
          'Unfortunately, this is only a 404 page. You may have mistyped the address, or the page has been moved to another URL.',
        )}
      </Text>
      <Group justify="center">
        <Button variant="subtle" size="md" component={Link} to="/">
          {t('components.pageNotFound.homeButton', 'Take me back to home page')}
        </Button>
      </Group>
    </Container>
  );
}
