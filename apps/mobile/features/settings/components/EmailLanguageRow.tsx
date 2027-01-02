import { SUPPORTED_LANGUAGES, type Language } from '@guallet/api-client';
import { useUserSettingsMutations } from '@guallet/api-react';
import { useAlert, useTheme } from '@guallet/luna-mobile';
import { MailIcon } from '@guallet/luna-mobile/icons';
import { useState } from 'react';
import { SelectionSheet } from '@/components/ui/SelectionSheet';
import { useMobileUserPreferences } from '../useMobileUserPreferences';
import { SettingsRow } from './SettingsRow';

const languageLabels: Record<Language, string> = {
  en: 'English',
  es: 'Spanish',
};

/** The app itself is only in English; this is the language of the emails. */
export function EmailLanguageRow() {
  const { colors } = useTheme();
  const showAlert = useAlert();
  const { settings } = useMobileUserPreferences();
  const { updateUserSettingsMutation } = useUserSettingsMutations();
  const [isOpen, setIsOpen] = useState(false);
  const language = settings?.language ?? null;

  const save = async (id: string | null) => {
    const selected = SUPPORTED_LANGUAGES.find((option) => option === id);
    if (!selected || selected === language) return;
    try {
      await updateUserSettingsMutation.mutateAsync({ language: selected });
    } catch {
      showAlert({
        title: 'Couldn’t update the language of your emails',
        message: 'Please try again in a moment.',
      });
    }
  };

  return (
    <>
      <SettingsRow
        disabled={!settings || updateUserSettingsMutation.isPending}
        icon={<MailIcon color={colors.accent.primary} size={21} />}
        isLoading={updateUserSettingsMutation.isPending}
        label="Email language"
        onPress={() => setIsOpen(true)}
        value={language ? languageLabels[language] : undefined}
      />
      <SelectionSheet
        onClose={() => setIsOpen(false)}
        onSelect={(id) => void save(id)}
        options={SUPPORTED_LANGUAGES.map((id) => ({
          id,
          label: languageLabels[id],
        }))}
        selectedId={language}
        title="Email language"
        visible={isOpen}
      />
    </>
  );
}
