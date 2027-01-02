import { useInstitution } from '@guallet/api-react';
import {
  Avatar,
  type AvatarProps,
  avatarSizes,
  useTheme,
} from '@guallet/luna-mobile';
import { BuildingBankIcon } from '@guallet/luna-mobile/icons';

export interface InstitutionAvatarProps extends Pick<
  AvatarProps,
  | 'size'
  | 'radius'
  | 'variant'
  | 'style'
  | 'textStyle'
  | 'imageStyle'
  | 'accessibilityLabel'
> {
  institutionId: string;
}

/** The logo of an institution, or a bank icon when there is none. */
export function InstitutionAvatar({
  institutionId,
  size = 'md',
  accessibilityLabel,
  ...avatarProps
}: Readonly<InstitutionAvatarProps>) {
  const { colors } = useTheme();
  const { institution } = useInstitution(institutionId);
  const dimension = typeof size === 'number' ? size : avatarSizes[size];

  return (
    <Avatar
      {...avatarProps}
      size={size}
      src={institution?.image_src}
      contentFit="contain"
      accessibilityLabel={
        accessibilityLabel ?? (institution?.name?.trim() || 'Institution')
      }
    >
      <BuildingBankIcon size={dimension * 0.6} color={colors.text.secondary} />
    </Avatar>
  );
}
