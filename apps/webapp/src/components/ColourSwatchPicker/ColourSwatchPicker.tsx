import {
  CheckIcon,
  ColorSwatch,
  Group,
  Input,
  InputWrapperProps,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { COLOUR_SWATCHES } from './colourSwatches';

interface ColourSwatchPickerProps extends Omit<InputWrapperProps, 'onChange'> {
  value: string;
  onChange: (colour: string) => void;
}

/**
 * A row of colour swatches. A saved colour outside the palette is shown
 * first so it stays selectable.
 */
export function ColourSwatchPicker({
  value,
  onChange,
  ...props
}: Readonly<ColourSwatchPickerProps>) {
  const { t } = useTranslation();
  const isCustom =
    !!value &&
    !COLOUR_SWATCHES.some(
      (swatch) => swatch.toLowerCase() === value.toLowerCase(),
    );
  const swatches = isCustom ? [value, ...COLOUR_SWATCHES] : COLOUR_SWATCHES;

  return (
    <Input.Wrapper {...props}>
      <Group gap={10} mt={6} role="radiogroup">
        {swatches.map((swatch) => {
          const selected = swatch.toLowerCase() === value.toLowerCase();
          return (
            <ColorSwatch
              key={swatch}
              component="button"
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={t('components.colourSwatchPicker.swatch', {
                defaultValue: 'Colour {{colour}}',
                colour: swatch,
              })}
              color={swatch}
              size={32}
              onClick={() => onChange(swatch)}
              style={{
                cursor: 'pointer',
                color: '#fff',
                outline: selected
                  ? `2px solid ${swatch}`
                  : '2px solid transparent',
                outlineOffset: 2,
              }}
            >
              {selected && <CheckIcon width={12} />}
            </ColorSwatch>
          );
        })}
      </Group>
    </Input.Wrapper>
  );
}
