import { useTheme } from '@guallet/ui-react';
import { Box, Flex, Group, Stack, Text, TextInput, Title } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { ReactNode } from 'react';

export interface ScreenHeaderSearch {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

interface ScreenHeaderProps {
  title: string;
  /** Small uppercase label above the title, such as today's date. */
  eyebrow?: ReactNode;
  /** One line of supporting text under the title. */
  description?: ReactNode;
  actions?: ReactNode;
  search?: ScreenHeaderSearch;
  pinned?: boolean;
}

/**
 * Clarity page header: an optional eyebrow, the page title and its actions.
 * Below the `sm` breakpoint the actions and search wrap under the title.
 */
export function ScreenHeader({
  title,
  eyebrow,
  description,
  actions,
  search,
  pinned = false,
}: Readonly<ScreenHeaderProps>) {
  const { colors, spacing } = useTheme();

  const pinnedStyle = pinned
    ? {
        position: 'sticky' as const,
        top: 'var(--app-shell-header-height, 0px)',
        zIndex: 100,
        background: colors.surface.background.page,
        paddingTop: spacing.sm,
        paddingBottom: spacing.sm,
      }
    : {};

  return (
    <Box component="header" style={pinnedStyle}>
      <Flex
        direction={{ base: 'column', sm: 'row' }}
        justify="space-between"
        align={{ base: 'stretch', sm: 'flex-end' }}
        gap="md"
      >
        <Stack gap={4} style={{ minWidth: 0 }}>
          {eyebrow && <Text className="gu-eyebrow">{eyebrow}</Text>}
          <Title order={1}>{title}</Title>
          {description && (
            <Text size="sm" c="dimmed">
              {description}
            </Text>
          )}
        </Stack>
        {(search || actions) && (
          <Group gap="sm" wrap="wrap" style={{ flexShrink: 0 }}>
            {search && (
              <TextInput
                style={{ flex: '1 1 240px', maxWidth: 420 }}
                value={search.value}
                leftSection={<IconSearch size={16} />}
                placeholder={search.placeholder}
                aria-label={search.placeholder}
                onChange={(e) => search.onChange(e.target.value)}
              />
            )}
            {actions}
          </Group>
        )}
      </Flex>
    </Box>
  );
}
