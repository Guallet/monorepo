import { Box, Container, Grid, Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { BudgetsPreview } from './BudgetsPreview';
import { DocLink } from './DocLink';
import { FeatureTile } from './FeatureTile';
import { PropertyPreview } from './PropertyPreview';
import { SavingGoalPreview } from './SavingGoalPreview';
import { TransactionsPreview } from './TransactionsPreview';
import classes from '../Landing.module.css';

export function LandingFeatures() {
  const { t } = useTranslation();

  return (
    <Box component="section" id="features" className={classes.section}>
      <Container size="xl">
        <Title order={2} className={classes.sectionTitle} maw="16em">
          {t(
            'landing.features.title',
            'Everything you need to manage your money',
          )}
        </Title>

        <Grid gap="lg" mt="var(--gu-space-xxl)">
          <Grid.Col span={{ base: 12, md: 7 }}>
            <FeatureTile
              title={t(
                'landing.features.transactions.title',
                'Every transaction, sorted',
              )}
              description={t(
                'landing.features.transactions.description',
                'Your rules suggest a category for each transaction, and nothing changes until you accept it.',
              )}
            >
              <TransactionsPreview />
            </FeatureTile>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 5 }}>
            <FeatureTile
              title={t(
                'landing.features.budgets.title',
                'Budgets you can keep an eye on',
              )}
              description={t(
                'landing.features.budgets.description',
                'Set budgets for each category and see how close you are to your limits.',
              )}
            >
              <BudgetsPreview />
            </FeatureTile>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 5 }}>
            <FeatureTile
              title={t(
                'landing.features.savingGoals.title',
                'Goals with a finish line',
              )}
              description={t(
                'landing.features.savingGoals.description',
                'Pick an amount and a date, and follow progress through your account balances.',
              )}
            >
              <SavingGoalPreview />
            </FeatureTile>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 7 }}>
            <FeatureTile
              title={t(
                'landing.features.properties.title',
                'Your home, counted in',
              )}
              description={t(
                'landing.features.properties.description',
                'Follow the value of your property, link its mortgage and see your equity in your net worth.',
              )}
            >
              <PropertyPreview />
            </FeatureTile>
          </Grid.Col>
        </Grid>

        <Box className={classes.linkGrid} mt="var(--gu-space-xxl)">
          <DocLink
            path="/guide/bank-connections"
            title={t(
              'landing.features.bankConnections.title',
              'Bank connections',
            )}
            description={t(
              'landing.features.bankConnections.description',
              'Connect through BankSync, Lunch Flow, Synci or Nordigen with your own credentials, encrypted for your account.',
            )}
          />
          <DocLink
            path="/guide/reports"
            title={t('landing.features.reports.title', 'Reports')}
            description={t(
              'landing.features.reports.description',
              'See your cash flow by month, and where your money goes.',
            )}
          />
          <DocLink
            path="/guide/subscriptions"
            title={t('landing.features.subscriptions.title', 'Subscriptions')}
            description={t(
              'landing.features.subscriptions.description',
              'Bills, memberships and income that repeat, with their next payment dates.',
            )}
          />
          <DocLink
            path="/guide/import-and-export"
            title={t(
              'landing.features.importExport.title',
              'Import and export',
            )}
            description={t(
              'landing.features.importExport.description',
              'Bring in CSV files, and take your data out as CSV, OFX or JSON.',
            )}
          />
          <DocLink
            path="/guide/ai-assistant"
            title={t('landing.features.aiAssistant.title', 'AI assistant')}
            description={t(
              'landing.features.aiAssistant.description',
              'Ask about your finances with the AI provider you choose. It gets a summary, not your single transactions.',
            )}
          />
          <DocLink
            path="/guide/mobile-app"
            title={t('landing.features.mobile.title', 'Mobile app')}
            description={t(
              'landing.features.mobile.description',
              'The same account and data on your phone.',
            )}
          />
        </Box>
      </Container>
    </Box>
  );
}
