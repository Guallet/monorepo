import { useEffect } from 'react';
import { toSupportedLanguage } from '@guallet/api-client';
import { useUserSettings } from './useUser';
import { useUserSettingsMutations } from './useUserSettingsMutations';

/**
 * Saves the app's language as the user's, unless they already have one, so
 * that emails sent later in the background use it. Render it for signed-in
 * users only.
 *
 * @param languageTags - The user's languages, preferred first
 */
export function useSaveInitialLanguage(languageTags: readonly string[]) {
  const { settings } = useUserSettings();
  // Nobody sees this fail or tries again, so it waits for the connection.
  const { updateUserSettingsMutation } = useUserSettingsMutations({
    networkMode: 'online',
  });
  const { mutate } = updateUserSettingsMutation;

  const language = languageTags
    .map((tag) => toSupportedLanguage(tag))
    .find(Boolean);
  // Undefined means an older API that can't save it.
  const isMissing = settings?.language === null;

  useEffect(() => {
    if (isMissing && language) {
      mutate({ initial_language: language });
    }
  }, [isMissing, language, mutate]);
}
