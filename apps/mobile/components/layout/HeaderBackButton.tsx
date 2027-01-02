import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '@guallet/luna-mobile';
import { type NativeStackNavigationOptions, useRouter } from 'expo-router';
import { Pressable } from 'react-native';

export function HeaderBackButton() {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <Pressable
      accessibilityLabel="Go back"
      accessibilityRole="button"
      hitSlop={12}
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/(protected)/(tabs)');
      }}
    >
      <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
    </Pressable>
  );
}

/**
 * For a screen that opens first in its own stack, where iOS shows no back
 * button because that stack has nothing to go back to.
 */
export const backHeaderOptions: NativeStackNavigationOptions = {
  headerBackVisible: false,
  headerLeft: () => <HeaderBackButton />,
};
