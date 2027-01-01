// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderScreen } from '@/test/renderScreen';
import { CalendarDateRangePicker } from './CalendarDateRangePicker';

type Range = { startDate: Date | null; endDate: Date | null };

function Picker({ onChange }: Readonly<{ onChange: (range: Range) => void }>) {
  const [range, setRange] = useState<Range>({
    startDate: new Date(2026, 11, 20),
    endDate: new Date(2026, 11, 21),
  });
  return (
    <CalendarDateRangePicker
      {...range}
      onRangeChanged={(next) => {
        if (next) {
          setRange(next);
          onChange(next);
        }
      }}
    />
  );
}

describe('CalendarDateRangePicker', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it.each(['America/New_York', 'UTC', 'Europe/Madrid'])(
    'gives the days clicked in the calendar in %s',
    async (timeZone) => {
      vi.stubEnv('TZ', timeZone);
      // The calendar opens on the current month. Keep user-event timers real.
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 15, 12) });
      const onChange = vi.fn();
      const { user } = await renderScreen(<Picker onChange={onChange} />, {});

      await user.click(screen.getByRole('button', { name: '3 December 2026' }));
      await user.click(screen.getByRole('button', { name: '5 December 2026' }));

      expect(onChange).toHaveBeenLastCalledWith({
        startDate: new Date(2026, 11, 3),
        endDate: new Date(2026, 11, 5),
      });
    },
  );
});
