import { Box, BoxProps, Text, Title } from '@mantine/core';
import { ReactNode } from 'react';
import classes from '../Landing.module.css';

interface FeatureTileProps extends BoxProps {
  title: string;
  description: string;
  /** A small, made-up example of the feature. */
  children: ReactNode;
}

export function FeatureTile({
  title,
  description,
  children,
  ...props
}: Readonly<FeatureTileProps>) {
  return (
    <Box component="article" className={classes.tile} {...props}>
      <Box>
        <Title order={3} className={classes.tileTitle}>
          {title}
        </Title>
        <Text c="dimmed" mt="xs" maw="32rem">
          {description}
        </Text>
      </Box>
      {children}
    </Box>
  );
}
