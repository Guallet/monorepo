import { Box, Text } from '@mantine/core';
import { IconArrowUpRight } from '@tabler/icons-react';
import { DOCS_URL, EXTERNAL_LINK } from '../links';
import classes from '../Landing.module.css';

interface DocLinkProps {
  title: string;
  description: string;
  /** Path of the page in the docs site, such as `/guide/accounts`. */
  path: string;
}

export function DocLink({ title, description, path }: Readonly<DocLinkProps>) {
  return (
    <a
      href={`${DOCS_URL}${path}`}
      {...EXTERNAL_LINK}
      className={classes.docLink}
    >
      <Box>
        <Text className={classes.docLinkTitle}>{title}</Text>
        <Text size="sm" c="dimmed" mt="xs">
          {description}
        </Text>
      </Box>
      <IconArrowUpRight size={20} stroke={1.5} aria-hidden />
    </a>
  );
}
