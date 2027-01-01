import { useAuth } from '@guallet/auth';
import { reloadAppAsync } from 'expo';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { clearAppData, loadAppLock, persistAppLock } from './appLockStorage';
import { confirmBiometrics, unlockWithBiometrics } from './biometrics';

const logoutTimeoutMs = 5000;

interface AppLockContextValue {
  isEnabled: boolean;
  /** Nothing of the account may be on screen. */
  isLocked: boolean;
  /** Why the last check failed. Null while one is running. */
  failure: string | null;
  unlock: () => Promise<void>;
  /** Returns why it couldn't be turned on, or null. Throws if not saved. */
  enable: () => Promise<string | null>;
  disable: () => Promise<void>;
  isResetting: boolean;
  /** Sign out, remove everything from the device and start the app again. */
  resetApp: () => Promise<void>;
}

const AppLockContext = createContext<AppLockContextValue | null>(null);

/**
 * Ask for the user's face or fingerprint once per app start, before showing a
 * session. It only guards this device: the server knows nothing about it.
 */
export function AppLockProvider({ children }: Readonly<PropsWithChildren>) {
  const { isAuthenticated, logout } = useAuth();
  const [isEnabled, setIsEnabled] = useState<boolean | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [reset, setReset] = useState<'idle' | 'running' | 'failed'>('idle');
  const isChecking = useRef(false);

  useEffect(() => {
    let isActive = true;
    void loadAppLock()
      // Unreadable is not the same as off.
      .catch(() => true)
      .then((saved) => {
        if (isActive) setIsEnabled(saved);
      });
    return () => {
      isActive = false;
    };
  }, []);

  // Not decided once at startup: without a connection the session can appear
  // later, and it must not get past the lock then.
  const needsUnlock = isEnabled === true && !isUnlocked && isAuthenticated;

  const unlock = useCallback(async () => {
    if (isChecking.current) return;
    isChecking.current = true;
    setFailure(null);
    const reason = await unlockWithBiometrics();
    isChecking.current = false;
    if (reason) {
      setFailure(reason);
      return;
    }
    setIsUnlocked(true);
    setReset('idle');
  }, []);

  useEffect(() => {
    if (needsUnlock) void unlock();
  }, [needsUnlock, unlock]);

  const enable = useCallback(async () => {
    const reason = await confirmBiometrics();
    if (reason) return reason;
    await persistAppLock(true);
    setIsUnlocked(true);
    setIsEnabled(true);
    return null;
  }, []);

  const disable = useCallback(async () => {
    await persistAppLock(false);
    setIsEnabled(false);
  }, []);

  const resetApp = useCallback(async () => {
    setReset('running');
    try {
      // Offline, the server can't be told. The device is cleared all the same.
      let timeout: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        // Remote sign-out is best effort. A rejected request must not skip
        // removing the device session, even before the timeout expires.
        logout().catch(() => undefined),
        new Promise((resolve) => {
          timeout = setTimeout(() => resolve(null), logoutTimeoutMs);
        }),
      ]);
      clearTimeout(timeout);
      await clearAppData();
      // The session and the loaded data are also in memory.
      await reloadAppAsync('App data cleared');
    } catch (error) {
      setReset('failed');
      throw error;
    }
  }, [logout]);

  const value = useMemo(
    () => ({
      isEnabled: isEnabled === true,
      // Signing out is the first step of a reset, and a sign-in started before
      // the last one would be lost.
      isLocked: isEnabled === null || needsUnlock || reset !== 'idle',
      failure,
      unlock,
      enable,
      disable,
      isResetting: reset === 'running',
      resetApp,
    }),
    [isEnabled, needsUnlock, failure, unlock, enable, disable, reset, resetApp],
  );

  return (
    <AppLockContext.Provider value={value}>{children}</AppLockContext.Provider>
  );
}

export function useAppLock() {
  const context = useContext(AppLockContext);
  if (!context) throw new Error('useAppLock requires AppLockProvider');
  return context;
}
