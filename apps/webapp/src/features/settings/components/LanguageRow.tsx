import { useDisclosure } from '@mantine/hooks';
import { useLocale } from '@/i18n/useLocale';
import { useUserSettingsMutations } from '@guallet/api-react';
import { toSupportedLanguage } from '@guallet/api-client';
import { BaseRow } from '@guallet/ui-react';
import { IconEdit } from '@tabler/icons-react';
import { Button, Group, Modal, Select, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export function LanguageRow() {
  const { locale, language, setLocale } = useLocale();
  const { t } = useTranslation();
  const { updateUserSettingsMutation } = useUserSettingsMutations();
  const [isOpen, { open, close }] = useDisclosure(false);
  const [selectedLanguage, setSelectedLanguage] = useState(language);

  const languageOptions = [
    {
      value: 'en',
      label: t(
        'screens.settings.preferences.language.options.english',
        'English',
      ),
    },
    {
      value: 'es',
      label: t(
        'screens.settings.preferences.language.options.spanish',
        'Spanish',
      ),
    },
  ];

  const openLanguageSelector = () => {
    setSelectedLanguage(language);
    open();
  };

  const saveLanguage = () => {
    const newLanguage = toSupportedLanguage(selectedLanguage);
    if (!newLanguage) return;
    void setLocale(newLanguage);
    // The app keeps its language on this device. The account's is for emails.
    // Unlike `mutate`, it still reports errors after leaving this screen.
    updateUserSettingsMutation
      .mutateAsync({ language: newLanguage })
      .catch(() => {
        notifications.show({
          title: t(
            'screens.settings.preferences.language.error.title',
            'Error',
          ),
          message: t(
            'screens.settings.preferences.language.error.message',
            'The app’s language changed, but we couldn’t update the language of your emails. Please try again.',
          ),
          color: 'red',
        });
      });
    close();
  };

  return (
    <>
      <Modal
        opened={isOpen}
        onClose={close}
        title={t(
          'screens.settings.preferences.language.modal.title',
          'Select language',
        )}
        centered
      >
        <Stack>
          <Select
            aria-label={t(
              'screens.settings.preferences.language.modal.title',
              'Select language',
            )}
            data={languageOptions}
            value={selectedLanguage}
            onChange={(value) => {
              if (value) setSelectedLanguage(value);
            }}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={close}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button onClick={saveLanguage}>{t('common.save', 'Save')}</Button>
          </Group>
        </Stack>
      </Modal>

      <BaseRow
        label={t(
          'screens.settings.preferences.language.label',
          'Default language',
        )}
        value={
          languageOptions.find((option) => option.value === language)?.label ??
          locale
        }
        onClick={openLanguageSelector}
        rightSection={<IconEdit size={20} strokeWidth={1.5} />}
      />
    </>
  );
}
