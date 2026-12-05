import type { GualletTheme } from '@guallet/theme';

// Type-only augmentation; this module intentionally has no runtime code.

declare module 'react-native-unistyles' {
  export interface UnistylesThemes {
    light: GualletTheme;
    dark: GualletTheme;
  }
}
