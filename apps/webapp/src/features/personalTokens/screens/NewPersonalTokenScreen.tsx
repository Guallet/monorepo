import { FormCard } from '@/components/Forms/FormCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { FormSection } from '@/components/Forms/FormSection';
import { ApiError, PersonalTokenExpiryDays } from '@guallet/api-client';
import { usePersonalTokensMutations } from '@guallet/api-react';
import {
  Checkbox,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PersonalTokenCreatedModal } from '../components/PersonalTokenCreatedModal';
import { ResourceAccessRow } from '../components/ResourceAccessRow';
import { useResourceLabels } from '../hooks/useResourceLabels';
import {
  NO_RESOURCE_ACCESS,
  PERSONAL_TOKEN_RESOURCES,
  PersonalTokenResource,
  READ_ONLY_RESOURCES,
  ResourceAccessMap,
  normalizeProfileAccess,
  toPersonalTokenScopes,
} from '../models/personalTokenScopes';

const MAX_NAME_LENGTH = 64;
const EXPIRY_OPTIONS: PersonalTokenExpiryDays[] = [7, 30, 90, 365];

type PersonalTokenFormValues = {
  name: string;
  expiresInDays: string;
  access: ResourceAccessMap;
  profile: boolean;
  email: boolean;
};

export function NewPersonalTokenScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { createPersonalTokenMutation } = usePersonalTokensMutations();
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const resourceLabels = useResourceLabels();
  // These scopes cover more than their name says.
  const resourceDescriptions: Partial<Record<PersonalTokenResource, string>> = {
    categories: t(
      'screens.settings.personalTokens.form.resourceDescriptions.categories',
      'Includes your categorisation rules.',
    ),
    budgets: t(
      'screens.settings.personalTokens.form.resourceDescriptions.budgets',
      'Includes your saving goals and regular payments.',
    ),
    properties: t(
      'screens.settings.personalTokens.form.resourceDescriptions.properties',
      'Includes their addresses and notes. Debt and equity also need access to accounts.',
    ),
  };

  const form = useForm<PersonalTokenFormValues>({
    initialValues: {
      name: '',
      expiresInDays: '30',
      access: NO_RESOURCE_ACCESS,
      profile: false,
      email: false,
    },
    validate: {
      name: (value) => {
        if (value.trim() === '') {
          return t(
            'screens.settings.personalTokens.form.name.required',
            'Name is required',
          );
        }
        return value.trim().length > MAX_NAME_LENGTH
          ? t('screens.settings.personalTokens.form.name.tooLong', {
              max: MAX_NAME_LENGTH,
              defaultValue: 'Use at most {{max}} characters',
            })
          : null;
      },
      access: (_value, values) =>
        toPersonalTokenScopes(values.access, values).length === 0
          ? t(
              'screens.settings.personalTokens.form.scopes.required',
              'Choose at least one scope',
            )
          : null,
    },
  });

  const closeForm = () => void navigate({ to: '/settings/api-tokens' });

  const save = async (values: PersonalTokenFormValues) => {
    try {
      const created = await createPersonalTokenMutation.mutateAsync({
        request: {
          name: values.name.trim(),
          scopes: toPersonalTokenScopes(values.access, values),
          expiresInDays: Number(
            values.expiresInDays,
          ) as PersonalTokenExpiryDays,
        },
      });
      setCreatedToken(created.token);
    } catch (error) {
      console.error('Failed to create personal access token:', error);
      const isRejected = error instanceof ApiError && error.status === 400;
      notifications.show({
        title: t('screens.settings.personalTokens.error.title', 'Error'),
        message: isRejected
          ? t(
              'screens.settings.personalTokens.form.rejected',
              'The token could not be created. You may already have the maximum of 20 tokens.',
            )
          : t(
              'screens.settings.personalTokens.form.error',
              'The token could not be created. Please try again.',
            ),
        color: 'error',
      });
    }
  };

  const scopesError = form.errors.access;

  return (
    <>
      <FormScreen
        eyebrow={t('screens.settings.personalTokens.title', 'API tokens')}
        title={t('screens.settings.personalTokens.new.title', 'New API token')}
        description={t(
          'screens.settings.personalTokens.new.description',
          'Give the token only the access your script needs.',
        )}
        onSubmit={form.onSubmit(save)}
        onClose={() => {
          // The token would still be created, without its secret being shown.
          if (!createPersonalTokenMutation.isPending) closeForm();
        }}
        submitLabel={t(
          'screens.settings.personalTokens.new.submitButton',
          'Create token',
        )}
        isSubmitting={createPersonalTokenMutation.isPending}
      >
        <FormCard>
          <FormSection>
            <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
              <TextInput
                required
                maxLength={MAX_NAME_LENGTH}
                label={t(
                  'screens.settings.personalTokens.form.name.label',
                  'Name',
                )}
                placeholder={t(
                  'screens.settings.personalTokens.form.name.placeholder',
                  'Monthly export script',
                )}
                {...form.getInputProps('name')}
              />
              <Select
                required
                allowDeselect={false}
                label={t(
                  'screens.settings.personalTokens.form.expiry.label',
                  'Expires after',
                )}
                data={EXPIRY_OPTIONS.map((days) => ({
                  value: String(days),
                  label: t('screens.settings.personalTokens.form.expiry.days', {
                    count: days,
                    defaultValue_one: '{{count}} day',
                    defaultValue_other: '{{count}} days',
                  }),
                }))}
                {...form.getInputProps('expiresInDays')}
              />
            </SimpleGrid>
          </FormSection>
          <FormSection
            title={t(
              'screens.settings.personalTokens.form.scopes.title',
              'Access',
            )}
            description={t(
              'screens.settings.personalTokens.form.scopes.description',
              'Read and write lets the token change data as well as read it.',
            )}
          >
            <Stack gap="sm">
              {PERSONAL_TOKEN_RESOURCES.map((resource) => (
                <ResourceAccessRow
                  key={resource}
                  label={resourceLabels[resource]}
                  description={resourceDescriptions[resource]}
                  readOnly={READ_ONLY_RESOURCES.includes(resource)}
                  value={form.values.access[resource]}
                  onChange={(value) => {
                    form.setFieldValue(`access.${resource}`, value);
                    form.clearFieldError('access');
                  }}
                />
              ))}
              <Checkbox
                label={t(
                  'screens.settings.personalTokens.form.scopes.profile',
                  'Your name and profile',
                )}
                {...form.getInputProps('profile', { type: 'checkbox' })}
                onChange={(event) => {
                  form.setValues(
                    normalizeProfileAccess({
                      profile: event.currentTarget.checked,
                      email: form.values.email,
                    }),
                  );
                  form.clearFieldError('access');
                }}
              />
              <Checkbox
                label={t(
                  'screens.settings.personalTokens.form.scopes.email',
                  'Your email address',
                )}
                description={t(
                  'screens.settings.personalTokens.form.scopes.emailRequiresProfile',
                  'Needs access to your name and profile too.',
                )}
                disabled={!form.values.profile}
                {...form.getInputProps('email', { type: 'checkbox' })}
                onChange={(event) => {
                  form.setFieldValue('email', event.currentTarget.checked);
                  form.clearFieldError('access');
                }}
              />
              {scopesError && (
                <Text size="sm" c="red" role="alert">
                  {scopesError}
                </Text>
              )}
            </Stack>
          </FormSection>
        </FormCard>
      </FormScreen>

      <PersonalTokenCreatedModal token={createdToken} onClose={closeForm} />
    </>
  );
}
