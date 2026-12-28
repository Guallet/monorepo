import { useEffect } from 'react';
import { toSupportedLanguage } from '@guallet/api-client';
import { useUserSettings } from './useUser';
import { useUserSettingsMutations } from './useUserSettingsMutations';

/**
 * Saves the app's language as the user's, unless they already have one, so
 * that emails sent later in the background use it. Render it for signed-in
 * users only.
 */
export function useSaveInitialLanguage(languageTag: string | null | undefined) {
  const { settings } = useUserSettings();
  const { updateUserSettingsMutation } = useUserSettingsMutations();
  const { mutate } = updateUserSettingsMutation;

  const language = toSupportedLanguage(languageTag);
  // Undefined means an older API that can't save it.
  const isMissing = settings?.language === null;

  useEffect(() => {
    if (isMissing && language) {
      mutate({ language });
    }
  }, [isMissing, language, mutate]);
}
