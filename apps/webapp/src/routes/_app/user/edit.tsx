import { FormCard } from '@/components/Forms/FormCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { FormSection } from '@/components/Forms/FormSection';
import { useUser } from '@guallet/api-react';
import { TextInput } from '@mantine/core';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export const Route = createFileRoute('/_app/user/edit')({
  component: EditUserPage,
});

const EDIT_USER_FORM_ID = 'edit-user-form';

function EditUserPage() {
  const { t } = useTranslation();
  const { user } = useUser();
  const navigate = useNavigate();

  return (
    <FormScreen
      eyebrow={t('screens.user.eyebrow', 'Profile')}
      title={t('screens.user.edit.title', 'Edit profile')}
      formId={EDIT_USER_FORM_ID}
      onClose={() => navigate({ to: '/user' })}
      submitLabel={t('screens.user.edit.submitButton', 'Save changes')}
    >
      <form method="post" id={EDIT_USER_FORM_ID}>
        <FormCard>
          <FormSection>
            <TextInput
              name="name"
              required
              label={t('screens.user.edit.fields.name.label', 'Name')}
              placeholder={t(
                'screens.user.edit.fields.name.placeholder',
                'Enter your name',
              )}
              defaultValue={user?.name}
            />
            <TextInput
              name="email"
              type="email"
              required
              label={t('screens.user.edit.fields.email.label', 'Email')}
              placeholder={t(
                'screens.user.edit.fields.email.placeholder',
                'Enter your email',
              )}
              defaultValue={user?.email}
            />
          </FormSection>
        </FormCard>
      </form>
    </FormScreen>
  );
}
