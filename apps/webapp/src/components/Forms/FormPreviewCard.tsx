import { Card, CardProps, Text } from '@mantine/core';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface FormPreviewCardProps extends CardProps {
  children: ReactNode;
}

/** Aside card showing how the item being edited will look in lists. */
export function FormPreviewCard({
  children,
  ...props
}: Readonly<FormPreviewCardProps>) {
  const { t } = useTranslation();

  return (
    <Card p="lg" {...props}>
      <Text className="gu-eyebrow" mb="md">
        {t('components.formPreviewCard.title', 'Preview')}
      </Text>
      {children}
    </Card>
  );
}
