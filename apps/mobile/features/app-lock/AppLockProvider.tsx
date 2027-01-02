import { sealSessionStorage } from '@/auth/sessionStorage';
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
  useSyncExternalStore,
  type PropsWithChildren,
} from 'react';
import { AppState } from 'react-native';
import { clearAppData, loadAppLock, persistAppLock } from './appLockStorage';
import { confirmBiometrics, unlockWithBiometrics } from './biometrics';

const logoutTimeoutMs = 5000;
/** How long a check may take to answer after the app is opened again. */
const lostCheckMs = 2000;

function subscribeToAppState(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}

type AuthActions = ReturnType<typeof useAuth>;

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
  /** Sign out. The lock goes with the session: the next user sets their own. */
  signOut: AuthActions['logout'];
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
  // Number of the check that is running, or null.
  const runningCheck = useRef<number | null>(null);
  const lastCheck = useRef(0);
  const isSigningOut = useRef(false);
  const appState = useSyncExternalStore(
    subscribeToAppState,
    () => AppState.currentState,
  );
  const wasInBackground = useRef(false);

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
    if (runningCheck.current !== null) return;
    lastCheck.current += 1;
    const check = lastCheck.current;
    runningCheck.current = check;
    setFailure(null);
    const reason = await unlockWithBiometrics();
    // Given up already, and perhaps another one or a reset is running.
    if (runningCheck.current !== check) return;
    runningCheck.current = null;
    if (reason) {
      setFailure(reason);
      return;
    }
    setIsUnlocked(true);
    setReset('idle');
  }, []);

  useEffect(() => {
    if (appState === 'background') wasInBackground.current = true;
  }, [appState]);

  // Android can't show the prompt in the background, and then never answers.
  const isWaiting = needsUnlock && appState === 'active';
  const hasAsked = useRef(false);
  useEffect(() => {
    if (!isWaiting) return undefined;
    if (!hasAsked.current) {
      hasAsked.current = true;
      wasInBackground.current = false;
      void unlock();
      return undefined;
    }
    if (!wasInBackground.current) return undefined;
    const check = runningCheck.current;
    if (check === null) return undefined;
    // The app was left during the check, whose answer may be lost.
    const timeout = setTimeout(() => {
      wasInBackground.current = false;
      if (runningCheck.current !== check) return;
      runningCheck.current = null;
      setFailure('The check was cancelled.');
    }, lostCheckMs);
    return () => clearTimeout(timeout);
  }, [isWaiting, unlock]);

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

  const signOut = useCallback(async () => {
    isSigningOut.current = true;
    return await logout();
  }, [logout]);

  // Not when the sign-out returns: it can fail, and leave the session there.
  useEffect(() => {
    if (isAuthenticated || !isSigningOut.current) return;
    isSigningOut.current = false;
    // If it fails, the lock only stays on.
    disable().catch(() => undefined);
  }, [isAuthenticated, disable]);

  const resetApp = useCallback(async () => {
    // A check must not open the app halfway.
    runningCheck.current = null;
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
      sealSessionStorage(true);
      await clearAppData();
      // The session and the loaded data are also in memory.
      await reloadAppAsync('App data cleared');
    } catch (error) {
      sealSessionStorage(false);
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
      signOut,
      isResetting: reset === 'running',
      resetApp,
    }),
    [
      isEnabled,
      needsUnlock,
      failure,
      unlock,
      enable,
      disable,
      signOut,
      reset,
      resetApp,
    ],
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
