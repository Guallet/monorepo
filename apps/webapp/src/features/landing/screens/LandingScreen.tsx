import { Box } from '@mantine/core';
import { useAuth } from '@guallet/auth';
import { LandingCta } from '../components/LandingCta';
import { LandingDocs } from '../components/LandingDocs';
import { LandingFeatures } from '../components/LandingFeatures';
import { LandingFooter } from '../components/LandingFooter';
import { LandingHeader } from '../components/LandingHeader';
import { LandingHero } from '../components/LandingHero';
import { LandingOpenSource } from '../components/LandingOpenSource';
import classes from '../Landing.module.css';

export function LandingScreen() {
  const { isAuthenticated } = useAuth();

  return (
    <Box className={classes.page}>
      <LandingHeader />
      <Box component="main" flex={1}>
        <LandingHero />
        <LandingFeatures />
        <LandingOpenSource />
        <LandingDocs />
        {!isAuthenticated && <LandingCta />}
      </Box>
      <LandingFooter />
    </Box>
  );
}
