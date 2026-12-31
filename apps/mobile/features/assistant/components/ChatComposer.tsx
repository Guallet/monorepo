import { Button, TextInput, useTheme } from '@guallet/luna-mobile';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

const MAX_MESSAGE_LENGTH = 4000;

interface ChatComposerProps {
  isReplying: boolean;
  isDisabled: boolean;
  /** Resolves to false if the message must be written again. */
  onSend: (content: string) => Promise<boolean>;
  onStop: () => void;
}

export function ChatComposer({
  isReplying,
  isDisabled,
  onSend,
  onStop,
}: Readonly<ChatComposerProps>) {
  const { colors, spacing } = useTheme();
  const [draft, setDraft] = useState('');
  const content = draft.trim();

  async function send() {
    if (!content || isDisabled || isReplying) return;
    setDraft('');
    const isAccepted = await onSend(content);
    if (!isAccepted) {
      setDraft((current) => [content, current].filter(Boolean).join('\n\n'));
    }
  }

  return (
    <View
      style={[
        styles.composer,
        {
          borderTopColor: colors.surface.border.primary,
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          paddingTop: spacing.sm,
        },
      ]}
    >
      <View style={styles.input}>
        <TextInput
          accessibilityLabel="Message"
          disabled={isDisabled}
          maxLength={MAX_MESSAGE_LENGTH}
          multiline
          onChangeText={setDraft}
          placeholder="Ask about your finances"
          style={styles.text}
          value={draft}
        />
      </View>
      {isReplying && (
        <Button
          accessibilityLabel="Stop the reply"
          variant="outline"
          onClick={onStop}
        >
          Stop
        </Button>
      )}
      {!isReplying && (
        <Button disabled={isDisabled || !content} onClick={() => void send()}>
          Send
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  composer: {
    alignItems: 'flex-start',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
  },
  input: { flex: 1 },
  text: { maxHeight: 120 },
});
