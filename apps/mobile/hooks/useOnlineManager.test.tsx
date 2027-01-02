import type { NetInfoState } from '@react-native-community/netinfo';
import { onlineManager } from '@guallet/api-react';
import { act, create } from 'react-test-renderer';
import { expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ addEventListener: vi.fn() }));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('@react-native-community/netinfo', () => ({ default: mocks }));

import { useOnlineManager } from './useOnlineManager';

function Host() {
  useOnlineManager();
  return null;
}

it.each([
  [null, null, true],
  [true, null, true],
  [true, true, true],
  [true, false, false],
  [false, null, false],
])(
  'with connected %s and reachable %s, online is %s',
  (isConnected, isInternetReachable, isOnline) => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    onlineManager.setOnline(!isOnline);
    act(() => {
      create(<Host />);
    });
    const [listener] = mocks.addEventListener.mock.lastCall as [
      (state: Partial<NetInfoState>) => void,
    ];
    listener({ isConnected, isInternetReachable } as Partial<NetInfoState>);
    expect(onlineManager.isOnline()).toBe(isOnline);
  },
);
