import {
  InstitutionButton,
  InstitutionText,
} from '@/features/institutions/components/InstitutionUi';
import { useTheme } from '@guallet/luna-mobile';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

interface AiStateProps {
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
  isLoading?: boolean;
}

/** What is shown in place of something that is loading, missing or broken. */
export function AiState({
  title,
  body,
  action,
  onAction,
  isLoading = false,
}: Readonly<AiStateProps>) {
  const { colors, spacing } = useTheme();
  return (
    <View style={[styles.state, { gap: spacing.md, padding: spacing.lg }]}>
      {isLoading && <ActivityIndicator color={colors.accent.primary} />}
      <InstitutionText heading>{title}</InstitutionText>
      {body && <InstitutionText secondary>{body}</InstitutionText>}
      {action && (
        <InstitutionButton variant="outline" onClick={onAction}>
          {action}
        </InstitutionButton>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  state: { alignItems: 'center' },
});
