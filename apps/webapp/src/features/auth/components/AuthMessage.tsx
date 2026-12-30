import { Box, Text, Title, type BoxProps } from '@mantine/core';

interface AuthMessageProps extends BoxProps {
  title: string;
  description: string;
}

/** Heading and explanation at the top of a signed-out screen. */
export function AuthMessage({
  title,
  description,
  ...props
}: Readonly<AuthMessageProps>) {
  return (
    <Box mb="xl" {...props}>
      <Title order={1} size="h2" mb="sm">
        {title}
      </Title>
      <Text size="sm" c="dimmed">
        {description}
      </Text>
    </Box>
  );
}
