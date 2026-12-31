import { BuildConfig } from '@/BuildConfig';
import { ExternalLink } from '@/components/external-link';
import { Label, useTheme } from '@guallet/luna-mobile';
import { CheckIcon } from '@guallet/luna-mobile/icons';
import { Pressable, StyleSheet, View } from 'react-native';

interface TermsCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  error?: string;
}

/** The terms are pages of the webapp: without its address there are no links. */
export function TermsCheckbox({
  checked,
  onChange,
  disabled = false,
  error,
}: Readonly<TermsCheckboxProps>) {
  const { borderRadius, colors, spacing, typography } = useTheme();
  const webappUrl = BuildConfig.WEBAPP_URL.replace(/\/+$/, '');
  let borderColor = colors.surface.border.input;
  if (error) borderColor = colors.status.error;
  if (checked) borderColor = colors.accent.primary;
  let boxColor = colors.surface.background.input;
  if (checked) boxColor = colors.accent.primary;
  const linkStyle = {
    color: colors.accent.primary,
    fontSize: typography.sizes.sm,
    fontWeight: '600',
    paddingVertical: spacing.sm,
  } as const;

  return (
    <View>
      <Pressable
        accessibilityHint={error}
        accessibilityLabel="I agree to the Terms of Service and Privacy Policy"
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled }}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        style={[styles.row, { gap: spacing.sm }]}
      >
        <View
          style={[
            styles.box,
            {
              backgroundColor: boxColor,
              borderColor,
              borderRadius: borderRadius.sm,
            },
          ]}
        >
          {checked && (
            <CheckIcon
              accessible={false}
              color={colors.surface.background.primary}
              size={18}
            />
          )}
        </View>
        <Label size="sm" style={styles.text}>
          I agree to the Terms of Service and Privacy Policy
        </Label>
      </Pressable>
      {error && (
        <Label color={colors.status.error} size="sm">
          {error}
        </Label>
      )}
      {webappUrl && (
        <View style={[styles.links, { gap: spacing.md }]}>
          <ExternalLink href={`${webappUrl}/terms` as const} style={linkStyle}>
            Read the terms
          </ExternalLink>
          <ExternalLink
            href={`${webappUrl}/privacy` as const}
            style={linkStyle}
          >
            Read the privacy policy
          </ExternalLink>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', minHeight: 44 },
  box: {
    alignItems: 'center',
    borderWidth: 1,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  text: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap' },
});
