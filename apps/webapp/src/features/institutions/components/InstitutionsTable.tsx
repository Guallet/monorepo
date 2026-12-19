import { InstitutionDto } from '@guallet/api-client';
import { useTheme } from '@guallet/ui-react';
import {
  ActionIcon,
  Avatar,
  Badge,
  Group,
  Table,
  TableProps,
  Text,
  Tooltip,
} from '@mantine/core';
import { IconPencil, IconTrash } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

interface InstitutionsTableProps extends TableProps {
  institutions: InstitutionDto[];
  onEdit: (institution: InstitutionDto) => void;
  onDelete: (institution: InstitutionDto) => void;
}

export function InstitutionsTable({
  institutions,
  onEdit,
  onDelete,
  ...props
}: Readonly<InstitutionsTableProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();

  const rows = institutions.map((institution) => {
    const isOwn = institution.user_id !== null;
    return (
      <Table.Tr key={institution.id}>
        <Table.Td>
          <Group gap={spacing.sm} wrap="nowrap">
            <Avatar
              src={institution.image_src}
              alt={institution.name}
              name={institution.name}
              radius="sm"
            />
            <Text size="sm" fw={500}>
              {institution.name}
            </Text>
          </Group>
        </Table.Td>
        <Table.Td>
          <Text size="sm" c="dimmed">
            {institution.countries.join(', ') || '—'}
          </Text>
        </Table.Td>
        <Table.Td>
          <Badge variant="light" color={isOwn ? 'blue' : 'gray'}>
            {isOwn
              ? t('feature.institutions.list.owner.yours', 'Yours')
              : t('feature.institutions.list.owner.shared', 'Shared')}
          </Badge>
        </Table.Td>
        <Table.Td>
          {isOwn && (
            <Group gap={spacing.xs} justify="flex-end" wrap="nowrap">
              <Tooltip label={t('feature.institutions.list.edit', 'Edit')}>
                <ActionIcon
                  variant="subtle"
                  aria-label={t(
                    'feature.institutions.list.editLabel',
                    'Edit {{name}}',
                    { name: institution.name },
                  )}
                  onClick={() => onEdit(institution)}
                >
                  <IconPencil size={16} />
                </ActionIcon>
              </Tooltip>
              <Tooltip label={t('feature.institutions.list.delete', 'Delete')}>
                <ActionIcon
                  variant="subtle"
                  color="red"
                  aria-label={t(
                    'feature.institutions.list.deleteLabel',
                    'Delete {{name}}',
                    { name: institution.name },
                  )}
                  onClick={() => onDelete(institution)}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Tooltip>
            </Group>
          )}
        </Table.Td>
      </Table.Tr>
    );
  });

  return (
    <Table striped highlightOnHover verticalSpacing="sm" {...props}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>
            {t('feature.institutions.list.columns.name', 'Name')}
          </Table.Th>
          <Table.Th>
            {t('feature.institutions.list.columns.countries', 'Countries')}
          </Table.Th>
          <Table.Th>
            {t('feature.institutions.list.columns.owner', 'Owner')}
          </Table.Th>
          <Table.Th
            aria-label={t(
              'feature.institutions.list.columns.actions',
              'Actions',
            )}
          />
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>{rows}</Table.Tbody>
    </Table>
  );
}
