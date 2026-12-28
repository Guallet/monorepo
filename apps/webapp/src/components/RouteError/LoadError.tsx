import { Text } from '@mantine/core';
import { useEffect } from 'react';

interface Props {
  error: unknown;
  /** The translated text to show. The error itself only goes to the console. */
  message: string;
}

/** Shown when the data of a details page can't be loaded. */
export function LoadError({ error, message }: Readonly<Props>) {
  useEffect(() => {
    console.error('Error loading the page', error);
  }, [error]);

  return <Text>{message}</Text>;
}
