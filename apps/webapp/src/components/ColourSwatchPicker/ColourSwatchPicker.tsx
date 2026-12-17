import {
  CheckIcon,
  ColorSwatch,
  Group,
  Input,
  InputWrapperProps,
} from '@mantine/core';
import { useId, useState } from 'react';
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
const inPalette = (colour: string) =>
  COLOUR_SWATCHES.some(
    (swatch) => swatch.toLowerCase() === colour.toLowerCase(),
  );

export function ColourSwatchPicker({
  value,
  onChange,
  id,
  ...props
}: Readonly<ColourSwatchPickerProps>) {
  const { t } = useTranslation();
  const generatedId = useId();
  const baseId = id ?? generatedId;
  // Keep the colour the form opened with, so choosing a palette colour does
  // not remove it from the options.
  const [initialColour] = useState(value);
  const custom = [initialColour, value].filter(
    (colour, index, all) =>
      !!colour && !inPalette(colour) && all.indexOf(colour) === index,
  );
  const swatches = [...custom, ...COLOUR_SWATCHES];
  const hasError = !!props.error && typeof props.error !== 'boolean';
  const describedBy =
    [
      hasError ? `${baseId}-error` : null,
      props.description ? `${baseId}-description` : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <Input.Wrapper id={baseId} labelElement="div" {...props}>
      <Group
        gap={8}
        mt={6}
        role="radiogroup"
        aria-labelledby={props.label ? `${baseId}-label` : undefined}
        aria-describedby={describedBy}
        aria-required={props.required || undefined}
        aria-invalid={hasError || undefined}
      >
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
              size={40}
              onClick={() => onChange(swatch)}
              style={{
                cursor: 'pointer',
                color: '#fff',
                // A ring, not an outline, so the keyboard focus outline
                // still shows on every swatch.
                boxShadow: selected
                  ? `0 0 0 2px var(--mantine-color-body), 0 0 0 4px ${swatch}`
                  : undefined,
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
