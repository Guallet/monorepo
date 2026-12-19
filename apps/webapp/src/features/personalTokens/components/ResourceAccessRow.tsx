import {
  Flex,
  SegmentedControl,
  SegmentedControlProps,
  Text,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { ResourceAccess } from '../models/personalTokenScopes';

interface ResourceAccessRowProps extends Omit<
  SegmentedControlProps,
  'data' | 'value' | 'onChange'
> {
  label: string;
  value: ResourceAccess;
  readOnly?: boolean;
  onChange: (value: ResourceAccess) => void;
}

/** One resource in the token form, with its access level. */
export function ResourceAccessRow({
  label,
  value,
  readOnly = false,
  onChange,
  ...props
}: Readonly<ResourceAccessRowProps>) {
  const { t } = useTranslation();

  const options = [
    {
      value: 'none',
      label: t('screens.settings.personalTokens.form.access.none', 'No access'),
    },
    {
      value: 'read',
      label: t('screens.settings.personalTokens.form.access.read', 'Read'),
    },
    ...(readOnly
      ? []
      : [
          {
            value: 'write',
            label: t(
              'screens.settings.personalTokens.form.access.write',
              'Read and write',
            ),
          },
        ]),
  ];

  return (
    <Flex
      direction={{ base: 'column', xs: 'row' }}
      justify="space-between"
      align={{ base: 'flex-start', xs: 'center' }}
      gap="xs"
    >
      <Text size="sm" fw={500}>
        {label}
      </Text>
      <SegmentedControl
        size="xs"
        aria-label={label}
        data={options}
        value={value}
        onChange={(next) => onChange(next as ResourceAccess)}
        {...props}
      />
    </Flex>
  );
}
