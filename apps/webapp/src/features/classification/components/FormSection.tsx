import { useTheme } from '@guallet/ui-react';
import { Stack, StackProps, Text } from '@mantine/core';
import { ReactNode } from 'react';

interface FormSectionProps extends StackProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function FormSection({
  title,
  description,
  children,
  ...props
}: Readonly<FormSectionProps>) {
  const { spacing } = useTheme();

  return (
    <Stack gap={spacing.md} {...props}>
      <Stack gap={2}>
        <Text fw={600}>{title}</Text>
        {description && (
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        )}
      </Stack>
      {children}
    </Stack>
  );
}
