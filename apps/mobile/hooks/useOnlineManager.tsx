import * as React from 'react';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@guallet/api-react';

export function useOnlineManager() {
  React.useEffect(() => {
    return NetInfo.addEventListener((state) => {
      // Null means that it is not known yet, as after opening the app.
      onlineManager.setOnline(
        state.isConnected !== false && state.isInternetReachable !== false,
      );
    });
  }, []);
}
