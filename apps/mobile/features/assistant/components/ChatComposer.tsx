import { Button, TextInput, useTheme } from '@guallet/luna-mobile';
import { useRef, useState } from 'react';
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
  // For a second press before the next render.
  const isLocked = useRef(false);
  const content = draft.trim();
  // A message that comes back joins what was written since.
  const isTooLong = draft.length > MAX_MESSAGE_LENGTH;
  let error: string | null = null;
  if (isTooLong) error = 'Use up to 4,000 characters.';
  // The phone would cut the text that is already over the limit.
  let maxLength: number | undefined = MAX_MESSAGE_LENGTH;
  if (isTooLong) maxLength = undefined;

  async function send() {
    if (isLocked.current) return;
    if (!content || isTooLong || isDisabled || isReplying) return;
    isLocked.current = true;
    setDraft('');
    const isAccepted = await onSend(content);
    isLocked.current = false;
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
          error={error}
          maxLength={maxLength}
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
        <Button
          disabled={isDisabled || isTooLong || !content}
          onClick={() => void send()}
        >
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
