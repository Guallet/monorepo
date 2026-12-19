import { Anchor, Box, Card, CardProps, Group, Text } from '@mantine/core';
import React from 'react';

interface WidgetCardProps extends CardProps {
  onClick?: () => void;
  title: string;
  children: React.ReactNode;
  /** Kept for callers; Clarity widget headers show the label only. */
  icon?: React.ReactNode;
  action?: React.ReactNode;
  /** A "View all" style link shown at the top right of the card. */
  viewAll?: { label: string; onClick: () => void };
  footer?: React.ReactNode;
}

/**
 * Clarity dashboard widget: uppercase label, optional link at the top right,
 * and the card signature from the theme (border, large radius, soft shadow).
 */
export function WidgetCard({
  onClick,
  title,
  children,
  action,
  viewAll,
  footer,
  // Destructured so it is not passed to the DOM.
  icon: _icon,
  ...props
}: Readonly<WidgetCardProps>) {
  return (
    <Card
      onClick={onClick}
      {...props}
      style={{
        cursor: onClick ? 'pointer' : 'default',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        ...props.style,
      }}
    >
      <Group justify="space-between" mb="md" wrap="nowrap" gap="sm">
        <Text component="h2" className="gu-eyebrow" m={0}>
          {title}
        </Text>
        {action}
        {viewAll && (
          <Anchor
            component="button"
            type="button"
            size="sm"
            fw={500}
            underline="never"
            onClick={(event) => {
              event.stopPropagation();
              viewAll.onClick();
            }}
            style={{ whiteSpace: 'nowrap' }}
          >
            {viewAll.label}
          </Anchor>
        )}
      </Group>

      <Box style={{ flex: 1, minWidth: 0 }}>{children}</Box>

      {footer && <Box mt="md">{footer}</Box>}
    </Card>
  );
}
