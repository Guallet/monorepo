import { generateColors } from '@mantine/colors-generator';
import { GualletTheme } from '@guallet/theme';
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Drawer,
  Input,
  Menu,
  Modal,
  Paper,
  Popover,
  SegmentedControl,
  createTheme,
  darken,
  type MantineColorsTuple,
  type MantineThemeOverride,
} from '@mantine/core';
import modalClasses from './Modal.module.css';

/**
 * A ten-shade scale whose shade 6 (the default interactive shade) is the
 * exact brand colour, so filled buttons keep AA contrast with white text.
 * Shades 7 to 9 darken it for hover and pressed states.
 */
function anchoredScale(color: string): MantineColorsTuple {
  const light = generateColors(color).slice(0, 6);
  return [
    ...light,
    color,
    darken(color, 0.15),
    darken(color, 0.3),
    darken(color, 0.45),
  ] as unknown as MantineColorsTuple;
}

export function createMantineGualletTheme(
  theme: GualletTheme,
): MantineThemeOverride {
  return createTheme({
    primaryColor: 'primary',
    primaryShade: 6,
    colors: {
      primary: anchoredScale(theme.colors.accent.primary),
      secondary: generateColors(theme.colors.accent.secondary),
      error: anchoredScale(theme.colors.status.error),
      success: generateColors(theme.colors.status.success),
      warning: generateColors(theme.colors.status.warning),
    },
    black: theme.colors.neutral.black,
    fontFamily: theme.typography.fontFamily,
    fontFamilyMonospace: theme.typography.fontFamilyMono,
    headings: {
      fontFamily: theme.typography.fontFamily,
      fontWeight: '700',
      // Headings scale down on small screens instead of wrapping awkwardly.
      sizes: {
        h1: {
          fontSize: 'clamp(1.625rem, 1.25rem + 1.2vw, 2rem)',
          lineHeight: '1.2',
        },
        h2: {
          fontSize: 'clamp(1.375rem, 1.15rem + 0.8vw, 1.75rem)',
          lineHeight: '1.25',
        },
        h3: { fontSize: '1.5rem', lineHeight: '1.3', fontWeight: '600' },
        h4: { fontSize: '1.25rem', lineHeight: '1.35', fontWeight: '600' },
        h5: { fontSize: '1.125rem', lineHeight: '1.4', fontWeight: '500' },
        h6: { fontSize: '1rem', lineHeight: '1.4', fontWeight: '500' },
      },
    },
    breakpoints: theme.breakpoints,
    defaultRadius: 'md',
    radius: {
      xs: `${theme.borderRadius.xs}px`,
      sm: `${theme.borderRadius.sm}px`,
      md: `${theme.borderRadius.md}px`,
      lg: `${theme.borderRadius.lg}px`,
      xl: `${theme.borderRadius.xl}px`,
    },
    spacing: {
      xs: `${theme.spacing.xs}px`,
      sm: `${theme.spacing.sm}px`,
      md: `${theme.spacing.md}px`,
      lg: `${theme.spacing.lg}px`,
      xl: `${theme.spacing.xl}px`,
    },
    shadows: {
      xs: '0 1px 2px rgba(0, 0, 0, 0.04)',
      sm: '0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.04)',
      md: '0 4px 12px rgba(0, 0, 0, 0.06), 0 1px 3px rgba(0, 0, 0, 0.04)',
      lg: '0 12px 24px rgba(0, 0, 0, 0.08), 0 2px 6px rgba(0, 0, 0, 0.04)',
      xl: '0 24px 48px rgba(0, 0, 0, 0.10), 0 4px 8px rgba(0, 0, 0, 0.04)',
    },
    components: {
      // The Guallet card signature: hairline border, large radius, soft shadow.
      Card: Card.extend({
        defaultProps: {
          radius: 'lg',
          withBorder: true,
          shadow: 'sm',
          padding: 'lg',
        },
      }),
      Paper: Paper.extend({ defaultProps: { radius: 'lg' } }),
      Button: Button.extend({ defaultProps: { radius: 'md' } }),
      ActionIcon: ActionIcon.extend({ defaultProps: { radius: 'md' } }),
      Input: Input.extend({ defaultProps: { radius: 'md' } }),
      Badge: Badge.extend({ defaultProps: { radius: 'sm' } }),
      SegmentedControl: SegmentedControl.extend({
        defaultProps: { radius: 'md' },
      }),
      Menu: Menu.extend({ defaultProps: { radius: 'md', shadow: 'lg' } }),
      Popover: Popover.extend({ defaultProps: { radius: 'md', shadow: 'lg' } }),
      // On phones every modal is full screen (see Modal.module.css).
      Modal: Modal.extend({
        defaultProps: {
          radius: 'lg',
          centered: true,
          overlayProps: { backgroundOpacity: 0.4, blur: 2 },
        },
        classNames: modalClasses,
      }),
      Drawer: Drawer.extend({
        defaultProps: { overlayProps: { backgroundOpacity: 0.4, blur: 2 } },
      }),
    },
    other: {
      colors: theme.colors,
    },
  });
}
