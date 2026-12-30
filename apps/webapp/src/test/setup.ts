import { afterEach, vi } from 'vitest';

// Only the tests that opt in to jsdom have a window. Mantine needs these
// browser APIs, which jsdom lacks: https://mantine.dev/guides/vitest
if (typeof window !== 'undefined') {
  const { cleanup } = await import('@testing-library/react');
  // Testing Library does this on its own only when Vitest globals are on.
  afterEach(cleanup);

  const { getComputedStyle } = window;
  window.getComputedStyle = (element) => getComputedStyle(element);
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.matchMedia = (media) => ({
    matches: false,
    media,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  });
  window.ResizeObserver = class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  };
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { addEventListener: vi.fn(), removeEventListener: vi.fn() },
  });
}
