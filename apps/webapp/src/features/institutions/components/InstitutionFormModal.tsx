import { ApiError, InstitutionDto } from '@guallet/api-client';
import { useInstitutionMutations } from '@guallet/api-react';
import { ResponsiveModal, useTheme } from '@guallet/ui-react';
import { Button, Group, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

interface InstitutionFormModalProps {
  opened: boolean;
  onClose: () => void;
  /**
   * The institution to edit, or null to create one. Mount the modal with a
   * key per institution so the form starts from its values.
   */
  institution: InstitutionDto | null;
}

const createInstitutionFormSchema = (t: TFunction) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, {
        message: t(
          'feature.institutions.form.validation.name',
          'Name is required',
        ),
      }),
    image_src: z.union([
      z.literal(''),
      z.url({
        protocol: /^https?$/,
        message: t(
          'feature.institutions.form.validation.url',
          'Enter an http(s) URL',
        ),
      }),
    ]),
    country: z.union([
      z.literal(''),
      z.string().regex(/^[A-Za-z]{2}$/, {
        message: t(
          'feature.institutions.form.validation.country',
          'Use a two-letter country code',
        ),
      }),
    ]),
  });
type InstitutionFormData = z.infer<
  ReturnType<typeof createInstitutionFormSchema>
>;

export function InstitutionFormModal({
  opened,
  onClose,
  institution,
}: Readonly<InstitutionFormModalProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { createInstitutionMutation, updateInstitutionMutation } =
    useInstitutionMutations();
  const isEditing = institution !== null;
  const isPending =
    createInstitutionMutation.isPending || updateInstitutionMutation.isPending;

  const form = useForm<InstitutionFormData>({
    initialValues: {
      name: institution?.name ?? '',
      image_src: institution?.image_src ?? '',
      country: '',
    },
    validate: zod4Resolver(createInstitutionFormSchema(t)),
  });

  async function onSubmit(values: InstitutionFormData) {
    const name = values.name.trim();
    const country = values.country ? values.country.toUpperCase() : undefined;
    try {
      if (institution) {
        await updateInstitutionMutation.mutateAsync({
          id: institution.id,
          request: {
            name,
            // An empty field clears an existing logo.
            image_src: values.image_src || null,
            country,
          },
        });
      } else {
        await createInstitutionMutation.mutateAsync({
          request: { name, image_src: values.image_src || undefined, country },
        });
      }
      notifications.show({
        color: 'green',
        message: t(
          'feature.institutions.form.notifications.success',
          '{{name}} saved.',
          { name },
        ),
      });
      onClose();
    } catch (error) {
      const forbidden = error instanceof ApiError && error.status === 403;
      notifications.show({
        color: 'red',
        title: t(
          'feature.institutions.form.notifications.error.title',
          'Could not save institution',
        ),
        message: forbidden
          ? t(
              'feature.institutions.form.notifications.error.shared',
              'Shared institutions cannot be changed.',
            )
          : t(
              'feature.institutions.form.notifications.error.message',
              'A network or server error occurred. Please try again.',
            ),
      });
    }
  }

  return (
    <ResponsiveModal
      opened={opened}
      onClose={isPending ? () => undefined : onClose}
      title={
        isEditing
          ? t('feature.institutions.form.editTitle', 'Edit institution')
          : t('feature.institutions.form.createTitle', 'New institution')
      }
    >
      <form onSubmit={form.onSubmit(onSubmit)}>
        <Stack gap={spacing.md}>
          <TextInput
            key={form.key('name')}
            required
            data-autofocus
            label={t('feature.institutions.form.fields.name.label', 'Name')}
            placeholder={t(
              'feature.institutions.form.fields.name.placeholder',
              'e.g. Local credit union',
            )}
            {...form.getInputProps('name')}
          />
          <TextInput
            key={form.key('image_src')}
            type="url"
            label={t('feature.institutions.form.fields.logo.label', 'Logo URL')}
            description={
              isEditing
                ? t(
                    'feature.institutions.form.fields.logo.editDescription',
                    'Optional. Clear the field to remove the logo.',
                  )
                : t(
                    'feature.institutions.form.fields.logo.description',
                    'Optional.',
                  )
            }
            placeholder="https://"
            {...form.getInputProps('image_src')}
          />
          <TextInput
            key={form.key('country')}
            maxLength={2}
            label={
              isEditing
                ? t(
                    'feature.institutions.form.fields.country.addLabel',
                    'Add country',
                  )
                : t('feature.institutions.form.fields.country.label', 'Country')
            }
            description={t(
              'feature.institutions.form.fields.country.description',
              'Optional two-letter code, such as GB.',
            )}
            {...form.getInputProps('country')}
          />
          {isEditing && institution.countries.length > 0 && (
            <Text size="sm" c="dimmed">
              {t(
                'feature.institutions.form.fields.country.current',
                'Current countries: {{countries}}',
                { countries: institution.countries.join(', ') },
              )}
            </Text>
          )}
          <Group justify="flex-end" gap={spacing.sm}>
            <Button variant="default" onClick={onClose} disabled={isPending}>
              {t('feature.institutions.form.cancel', 'Cancel')}
            </Button>
            <Button type="submit" loading={isPending}>
              {isEditing
                ? t('feature.institutions.form.save', 'Save changes')
                : t('feature.institutions.form.create', 'Create institution')}
            </Button>
          </Group>
        </Stack>
      </form>
    </ResponsiveModal>
  );
}
