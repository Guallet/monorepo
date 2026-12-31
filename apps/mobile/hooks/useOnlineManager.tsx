import * as React from 'react';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@guallet/api-react';
import { Platform } from 'react-native';

export function useOnlineManager() {
  React.useEffect(() => {
    // React Query already supports on reconnect auto refetch in web browser
    if (Platform.OS !== 'web') {
      return NetInfo.addEventListener((state) => {
        // Null means that it is not known yet, as after opening the app.
        onlineManager.setOnline(
          state.isConnected !== false && state.isInternetReachable !== false,
        );
      });
    }
  }, []);
}
