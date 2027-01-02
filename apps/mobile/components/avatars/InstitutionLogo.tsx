import { useInstitution } from '@guallet/api-react';
import { Avatar, type AvatarProps } from '@guallet/luna-mobile';

export interface InstitutionLogoProps extends Pick<
  AvatarProps,
  | 'size'
  | 'radius'
  | 'color'
  | 'variant'
  | 'style'
  | 'textStyle'
  | 'imageStyle'
  | 'accessibilityLabel'
> {
  institutionId: string;
}

/** The logo of an institution, or the placeholder of `Avatar`. */
export function InstitutionLogo({
  institutionId,
  accessibilityLabel,
  ...avatarProps
}: Readonly<InstitutionLogoProps>) {
  const { institution } = useInstitution(institutionId);

  return (
    <Avatar
      {...avatarProps}
      src={institution?.image_src}
      contentFit="contain"
      accessibilityLabel={
        accessibilityLabel ?? (institution?.name?.trim() || 'Institution')
      }
    />
  );
}
