import type { KeyboardEvent } from 'react';

/**
 * Props that make a row or card work as a button with the keyboard and screen
 * readers. Do not use it on an element that has buttons or links inside: put
 * a real button around its title instead.
 */
export function getPressableProps(onPress: () => void) {
  return {
    role: 'button',
    tabIndex: 0,
    onClick: () => onPress(),
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      // Stops Space from scrolling the page.
      event.preventDefault();
      // A held key must not press again and again.
      if (!event.repeat) onPress();
    },
  };
}
