import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PatternProblems,
  readPatternProblems,
} from '@/features/rules/models/patternProblems';

/** The conditions whose pattern the API refused in the last save. */
export function usePatternProblems() {
  const { t } = useTranslation();
  const [patternProblems, setPatternProblems] = useState<PatternProblems>();

  /** Shows the problems and returns true, or false if the error has none. */
  async function showPatternProblems(
    error: unknown,
    conditions: { id: string; value: string }[],
  ): Promise<boolean> {
    const problems = await readPatternProblems(error, conditions);
    if (Object.keys(problems).length === 0) return false;

    setPatternProblems(problems);
    notifications.show({
      title: t(
        'screens.rules.form.patternErrorNotification.title',
        'Check the conditions',
      ),
      message: t(
        'screens.rules.form.patternErrorNotification.message',
        "Some patterns can't be used. Fix the highlighted conditions and save again.",
      ),
      color: 'red',
    });
    return true;
  }

  return { patternProblems, showPatternProblems };
}
