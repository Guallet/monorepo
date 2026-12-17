import { Box, BoxProps, Group, Stack, Text, Title } from '@mantine/core';
import { ReactNode } from 'react';

interface FormSectionProps extends BoxProps {
  title?: string;
  description?: ReactNode;
  /** Short status shown at the right of the title, such as "3 selected". */
  meta?: ReactNode;
  children: ReactNode;
}

/** One group of related fields inside a `FormCard`. */
export function FormSection({
  title,
  description,
  meta,
  children,
  ...props
}: Readonly<FormSectionProps>) {
  return (
    <Box component="section" {...props}>
      <Stack gap="md">
        {title && (
          <Group justify="space-between" align="flex-start" wrap="nowrap">
            <Stack gap={2}>
              <Title order={2} fz="sm" fw={600} lh={1.4}>
                {title}
              </Title>
              {description && (
                <Text size="xs" c="dimmed">
                  {description}
                </Text>
              )}
            </Stack>
            {meta && (
              <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                {meta}
              </Text>
            )}
          </Group>
        )}
        {children}
      </Stack>
    </Box>
  );
}
