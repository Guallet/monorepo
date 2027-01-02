import { useAccount, useInstitution } from '@guallet/api-react';
import { Avatar, type AvatarProps } from '@guallet/luna-mobile';
import { StyleSheet } from 'react-native';
import { getAccountHue } from '@/features/accounts/models/account';

type AvatarStyleProps = Pick<
  AvatarProps,
  | 'size'
  | 'radius'
  | 'variant'
  | 'style'
  | 'textStyle'
  | 'imageStyle'
  | 'accessibilityLabel'
>;

export interface AccountImageProps extends AvatarStyleProps {
  /** The name of the account. Its initials show when there is no image. */
  name: string | undefined;
  institutionId: string | null;
}

/**
 * For screens that already have the account, so it isn't requested again.
 * Otherwise, use `AccountAvatar`.
 */
export function AccountImage({
  name = '',
  institutionId,
  variant,
  style,
  textStyle,
  accessibilityLabel,
  ...avatarProps
}: Readonly<AccountImageProps>) {
  const { institution } = useInstitution(institutionId);
  const words = name.trim().split(/\s+/).filter(Boolean);
  const hue = getAccountHue(name);
  // The colours of the name, unless the caller picks a variant.
  const isTinted = words.length > 0 && !variant;

  return (
    <Avatar
      {...avatarProps}
      variant={variant}
      src={institution?.image_src}
      // The initials of the first two words, as on the web.
      name={words.slice(0, 2).join(' ')}
      accessibilityLabel={
        accessibilityLabel ??
        ([name.trim(), institution?.name].filter(Boolean).join(', ') ||
          'Account')
      }
      style={[
        isTinted && {
          backgroundColor: `hsl(${hue}, 55%, 92%)`,
          borderColor: `hsl(${hue}, 45%, 70%)`,
          borderWidth: StyleSheet.hairlineWidth,
        },
        style,
      ]}
      textStyle={[isTinted && { color: `hsl(${hue}, 45%, 32%)` }, textStyle]}
      contentFit="contain"
    />
  );
}

export interface AccountAvatarProps extends AvatarStyleProps {
  accountId: string;
}

/** The logo of the account's institution, or the initials of the account. */
export function AccountAvatar({
  accountId,
  ...props
}: Readonly<AccountAvatarProps>) {
  const { account } = useAccount(accountId);

  return (
    <AccountImage
      {...props}
      name={account?.name}
      institutionId={account?.institutionId ?? null}
    />
  );
}
