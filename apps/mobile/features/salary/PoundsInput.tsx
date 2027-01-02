import { TextInput } from '@guallet/luna-mobile';
import { useRef, type ComponentProps } from 'react';
import { groupPounds, type TextSelection } from './salaryInput';

type PoundsInputProps = Omit<
  ComponentProps<typeof TextInput>,
  'keyboardType' | 'onChangeText' | 'onSelectionChange' | 'value'
> & {
  value: string;
  onChangeText: (text: string) => void;
};

/** Writes the thousands separators while the user types whole pounds. */
export function PoundsInput({
  value,
  onChangeText,
  ...props
}: Readonly<PoundsInputProps>) {
  const selections = useRef<TextSelection[]>([]);

  return (
    <TextInput
      {...props}
      keyboardType="number-pad"
      onChangeText={(text) => {
        onChangeText(groupPounds(text, value, selections.current));
        selections.current = [];
      }}
      onSelectionChange={({ nativeEvent }) => {
        selections.current = [
          ...selections.current.slice(-1),
          nativeEvent.selection,
        ];
      }}
      value={value}
    />
  );
}
