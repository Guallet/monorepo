import { Group, Table, Text } from '@mantine/core';
import { CategoryDataRowDto } from '@guallet/api-client';
import { useState } from 'react';
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import { formatCashFlowAmount } from '../models/cashFlow';

interface IProps {
  row: CategoryDataRowDto;
}

export function CashFlowRow({ row }: Readonly<IProps>) {
  const [isExpanded, setIsExpanded] = useState(false);
  const renderValues = (values: string[]) =>
    values.map((value, month) => (
      <Table.Td key={month} style={{ whiteSpace: 'nowrap' }}>
        {formatCashFlowAmount(value, row.currency)}
      </Table.Td>
    ));

  return (
    <>
      <Table.Tr
        style={{
          fontWeight: row.isParent ? 'bold' : 'normal',
        }}
        onClick={() => {
          setIsExpanded(!isExpanded);
        }}
      >
        <Table.Td>
          <Group>
            {isExpanded === false ? (
              <IconChevronDown size={15} />
            ) : (
              <IconChevronRight size={15} />
            )}

            <Text fw={700}>{row.categoryName}</Text>
          </Group>
        </Table.Td>
        {renderValues(row.values)}
      </Table.Tr>
      {isExpanded &&
        row.subcategories.map((subCategory) => (
          <Table.Tr
            key={subCategory.categoryId}
            style={{
              fontWeight: 'normal',
            }}
          >
            <Table.Td>{subCategory.categoryName}</Table.Td>
            {renderValues(subCategory.values)}
          </Table.Tr>
        ))}
    </>
  );
}
