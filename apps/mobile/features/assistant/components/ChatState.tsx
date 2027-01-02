import { Button, useTheme } from '@guallet/luna-mobile';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

interface ChatStateProps {
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
  isLoading?: boolean;
}

/** What an assistant screen shows in place of its content. */
export function ChatState({
  title,
  body,
  action,
  onAction,
  isLoading = false,
}: Readonly<ChatStateProps>) {
  const { colors, spacing, typography } = useTheme();
  return (
    <View style={[styles.state, { gap: spacing.sm, padding: spacing.lg }]}>
      {isLoading && <ActivityIndicator color={colors.accent.primary} />}
      <Text
        style={{
          color: colors.text.primary,
          fontSize: typography.sizes.lg,
          fontWeight: '600',
          textAlign: 'center',
        }}
      >
        {title}
      </Text>
      {body && (
        <Text
          style={{
            color: colors.text.secondary,
            fontSize: typography.sizes.sm,
            textAlign: 'center',
          }}
        >
          {body}
        </Text>
      )}
      {action && (
        <Button variant="outline" onClick={onAction}>
          {action}
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  state: { alignItems: 'center', flex: 1, justifyContent: 'center' },
});
