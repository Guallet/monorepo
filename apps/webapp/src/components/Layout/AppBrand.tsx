import {
  Group,
  Text,
  UnstyledButton,
  UnstyledButtonProps,
} from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { GualletLogo } from '../GualletLogo/GualletLogo';

interface AppBrandProps extends UnstyledButtonProps {
  onNavigate?: () => void;
}

export function AppBrand({ onNavigate, ...props }: Readonly<AppBrandProps>) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <UnstyledButton
      aria-label={t('layout.brand.home', 'Guallet, go to dashboard')}
      onClick={() => {
        navigate({ to: '/dashboard' });
        onNavigate?.();
      }}
      {...props}
    >
      <Group gap="sm" wrap="nowrap">
        <GualletLogo size={32} />
        <Text fw={700} fz="lg" style={{ letterSpacing: '-0.01em' }}>
          Guallet
        </Text>
      </Group>
    </UnstyledButton>
  );
}
