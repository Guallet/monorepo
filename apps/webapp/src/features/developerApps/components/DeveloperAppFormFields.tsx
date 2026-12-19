import { FormCard } from '@/components/Forms/FormCard';
import { FormSection } from '@/components/Forms/FormSection';
import {
  Radio,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import type { UseFormReturnType } from '@mantine/form';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DeveloperAppFormValues,
  MAX_APP_NAME_LENGTH,
} from '../models/developerAppForm';

interface DeveloperAppFormFieldsProps {
  form: UseFormReturnType<DeveloperAppFormValues>;
  /** An app's type is chosen once, when it is registered. */
  canChangeType: boolean;
  /** A section shown above the fields, such as the app's credentials. */
  header?: ReactNode;
  /** A section shown below the fields, such as deleting the app. */
  footer?: ReactNode;
}

/**
 * The card of fields shared by the register and edit screens. It renders the
 * `FormCard` itself so that each part is its own divided section.
 */
export function DeveloperAppFormFields({
  form,
  canChangeType,
  header,
  footer,
}: Readonly<DeveloperAppFormFieldsProps>) {
  const { t } = useTranslation();
  const isPublic = form.values.type === 'public';

  return (
    <FormCard>
      {header}
      <FormSection>
        <Stack gap="md">
          <TextInput
            required
            maxLength={MAX_APP_NAME_LENGTH}
            label={t('screens.settings.developerApps.form.name.label', 'Name')}
            description={t(
              'screens.settings.developerApps.form.name.description',
              'Users see this name, and your name as its creator, when they connect the app.',
            )}
            placeholder={t(
              'screens.settings.developerApps.form.name.placeholder',
              'Budget sync',
            )}
            {...form.getInputProps('name')}
          />
          <Radio.Group
            label={t(
              'screens.settings.developerApps.form.type.label',
              'App type',
            )}
            {...form.getInputProps('type')}
          >
            <Stack gap="xs" mt="xs">
              <Radio
                value="confidential"
                disabled={!canChangeType}
                label={t(
                  'screens.settings.developerApps.form.type.confidential',
                  'Server app',
                )}
                description={t(
                  'screens.settings.developerApps.form.type.confidentialDescription',
                  'Runs on a server that can keep a client secret.',
                )}
              />
              <Radio
                value="public"
                disabled={!canChangeType}
                label={t(
                  'screens.settings.developerApps.form.type.public',
                  'Public app',
                )}
                description={t(
                  'screens.settings.developerApps.form.type.publicDescription',
                  'A mobile, desktop, command-line or browser app. It has no secret and uses PKCE.',
                )}
              />
            </Stack>
          </Radio.Group>
        </Stack>
      </FormSection>
      <FormSection
        title={t(
          'screens.settings.developerApps.form.redirectUris.title',
          'Redirect URIs',
        )}
        description={
          isPublic
            ? t(
                'screens.settings.developerApps.form.redirectUris.publicDescription',
                'One per line, matched exactly. Use https, http://127.0.0.1:<port> or your app’s own scheme.',
              )
            : t(
                'screens.settings.developerApps.form.redirectUris.confidentialDescription',
                'One per line, matched exactly. Server apps must use https.',
              )
        }
      >
        <Textarea
          required
          autosize
          minRows={2}
          maxRows={10}
          aria-label={t(
            'screens.settings.developerApps.form.redirectUris.title',
            'Redirect URIs',
          )}
          placeholder={
            isPublic
              ? 'http://127.0.0.1:8765/callback'
              : 'https://example.com/oauth/callback'
          }
          styles={{
            input: { fontFamily: 'var(--mantine-font-family-monospace)' },
          }}
          {...form.getInputProps('redirectUris')}
        />
      </FormSection>
      <FormSection
        title={t('screens.settings.developerApps.form.links.title', 'Links')}
        description={t(
          'screens.settings.developerApps.form.links.description',
          'Optional. Shown to users when they connect the app.',
        )}
      >
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
          <TextInput
            type="url"
            label={t(
              'screens.settings.developerApps.form.homepage',
              'Home page',
            )}
            placeholder="https://"
            {...form.getInputProps('homepageUrl')}
          />
          <TextInput
            type="url"
            label={t(
              'screens.settings.developerApps.form.privacyPolicy',
              'Privacy policy',
            )}
            placeholder="https://"
            {...form.getInputProps('privacyPolicyUrl')}
          />
          <TextInput
            type="url"
            label={t('screens.settings.developerApps.form.terms', 'Terms')}
            placeholder="https://"
            {...form.getInputProps('termsUrl')}
          />
        </SimpleGrid>
        <Text size="xs" c="dimmed" mt="sm">
          {t(
            'screens.settings.developerApps.form.links.logoNotice',
            'Guallet does not show app logos, so users cannot be tracked when they open the consent page.',
          )}
        </Text>
      </FormSection>
      {footer}
    </FormCard>
  );
}
