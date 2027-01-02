import type { AiChatMessageRole } from '@guallet/api-client';
import { useTheme } from '@guallet/luna-mobile';
import { StyleSheet, Text, View } from 'react-native';

export interface ChatItem {
  id: string;
  role: AiChatMessageRole;
  content: string;
}

export function MessageBubble({ role, content }: Readonly<ChatItem>) {
  const { borderRadius, colors, spacing, typography } = useTheme();
  let author = 'Assistant';
  let color = colors.text.primary;
  let bubble = {
    alignSelf: 'flex-start' as 'flex-start' | 'flex-end',
    backgroundColor: colors.surface.background.primary,
    borderColor: colors.surface.border.primary,
  };
  if (role === 'user') {
    author = 'You';
    color = colors.button.onPrimary.default;
    bubble = {
      alignSelf: 'flex-end',
      backgroundColor: colors.button.primary.default,
      borderColor: colors.button.primary.default,
    };
  }

  return (
    <View
      style={[
        styles.bubble,
        bubble,
        {
          borderRadius: borderRadius.lg,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
        },
      ]}
    >
      <Text
        accessibilityLabel={`${author}: ${content}`}
        selectable
        style={{ color, fontSize: typography.sizes.md }}
      >
        {content}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { borderWidth: 1, maxWidth: '85%' },
});
