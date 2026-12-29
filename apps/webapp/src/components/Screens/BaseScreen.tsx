import { Box, LoadingOverlay, Stack } from '@mantine/core';
import { ReactNode } from 'react';
import { ScreenHeader, ScreenHeaderSearch } from './ScreenHeader';

/** Maximum content width for app screens, matching DESIGN.MD. */
export const SCREEN_MAX_WIDTH = 1200;

interface BaseScreenProps {
  isLoading?: boolean;
  children: ReactNode;
  fullScreen?: boolean;
  title?: string;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  search?: ScreenHeaderSearch;
  pinnedHeader?: boolean;
}

export function BaseScreen({
  children,
  isLoading = false,
  fullScreen = false,
  title,
  eyebrow,
  description,
  actions,
  search,
  pinnedHeader = false,
}: Readonly<BaseScreenProps>) {
  return (
    <Box
      pos="relative"
      maw={fullScreen ? undefined : SCREEN_MAX_WIDTH}
      mx="auto"
      style={{
        height: fullScreen ? '100dvh' : undefined,
        width: fullScreen ? '100dvw' : undefined,
      }}
    >
      <LoadingOverlay
        visible={isLoading}
        zIndex={1000}
        overlayProps={{ radius: 'sm', blur: 2 }}
      />
      {title ? (
        <Stack gap="lg">
          <ScreenHeader
            title={title}
            eyebrow={eyebrow}
            description={description}
            actions={actions}
            search={search}
            pinned={pinnedHeader}
          />
          <Box>{children}</Box>
        </Stack>
      ) : (
        children
      )}
    </Box>
  );
}
