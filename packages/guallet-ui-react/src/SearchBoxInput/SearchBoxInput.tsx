import { CloseButton, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';

interface SearchBoxInputProps extends Omit<
  React.ComponentProps<typeof TextInput>,
  'ref'
> {
  label?: string;
  query: string;
  description?: string;
  placeholder?: string;
  debounceWait?: number;
  /** Name of the button that empties the box. */
  clearLabel?: string;
  onSearchQueryChanged?: (newSearchQuery: string) => void;
}

export function SearchBoxInput({
  label,
  query,
  description,
  placeholder,
  onSearchQueryChanged,
  debounceWait = 200,
  clearLabel = 'Clear search',
  ...props
}: Readonly<SearchBoxInputProps>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputValue, setInputValue] = useState(query);
  const [filterValue] = useDebouncedValue(inputValue, debounceWait);

  useEffect(() => {
    onSearchQueryChanged?.(filterValue);
  }, [filterValue, onSearchQueryChanged]);

  return (
    <TextInput
      ref={inputRef}
      placeholder={placeholder ?? 'Search...'}
      label={label}
      aria-label={label ? undefined : (placeholder ?? 'Search...')}
      description={description}
      leftSection={<IconSearch />}
      rightSectionPointerEvents="all"
      rightSection={
        inputValue !== '' && (
          <CloseButton
            aria-label={clearLabel}
            onClick={() => {
              setInputValue('');
              // The button goes away, and the focus would go with it.
              inputRef.current?.focus();
            }}
          />
        )
      }
      value={inputValue}
      onChange={(event) => {
        setInputValue(event.currentTarget.value);
      }}
      {...props}
    />
  );
}
