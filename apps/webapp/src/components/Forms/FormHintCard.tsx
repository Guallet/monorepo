import { Card, CardProps, Text } from '@mantine/core';
import { ReactNode } from 'react';

interface FormHintCardProps extends CardProps {
  title: ReactNode;
  children?: ReactNode;
  /** `info` is tinted blue for numbers worked out from the form. */
  variant?: 'default' | 'info';
}

/** Short help or a worked-out figure shown beside or inside a form. */
export function FormHintCard({
  title,
  children,
  variant = 'default',
  ...props
}: Readonly<FormHintCardProps>) {
  const isInfo = variant === 'info';

  return (
    <Card
      p="lg"
      bg={isInfo ? 'primary.0' : undefined}
      withBorder={!isInfo}
      {...props}
    >
      <Text size="sm" fw={600} c={isInfo ? 'primary.8' : undefined}>
        {title}
      </Text>
      {children && (
        <Text size="xs" c={isInfo ? 'primary.9' : 'dimmed'} mt={4} lh={1.6}>
          {children}
        </Text>
      )}
    </Card>
  );
}
