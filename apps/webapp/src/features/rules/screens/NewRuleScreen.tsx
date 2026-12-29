import { FormHintCard } from '@/components/Forms/FormHintCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { RuleForm, RuleFormData } from '@/features/rules/components/RuleForm';
import { usePatternProblems } from '@/features/rules/hooks/usePatternProblems';
import { useFieldDefinitions, useRuleMutations } from '@guallet/api-react';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const RULE_FORM_ID = 'new-rule-form';

export function NewRuleScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const { fieldDefinitions } = useFieldDefinitions();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValid, setIsValid] = useState(false);
  const { patternProblems, showPatternProblems } = usePatternProblems();
  const { createRuleMutation } = useRuleMutations();

  const handleSubmit = async (data: RuleFormData) => {
    try {
      setIsSubmitting(true);

      await createRuleMutation.mutateAsync({
        request: {
          name: data.name,
          description: data.description || undefined,
          resultCategoryId: data.resultCategoryId,
          isActive: data.isActive,
          conditionLogic: data.conditionLogic,
          conditions: data.conditions.map((c, index) => ({
            field: c.field,
            operator: c.operator,
            value: c.value,
            order: index,
          })),
        },
      });

      notifications.show({
        title: t('screens.rules.create.notifications.success.title'),
        message: t('screens.rules.create.notifications.success.message'),
        color: 'green',
      });
      navigate({ to: '/categories/rules' });
    } catch (error) {
      console.error(error);
      if (await showPatternProblems(error, data.conditions)) return;
      notifications.show({
        title: t('screens.rules.create.notifications.error.title'),
        message: t('screens.rules.create.notifications.error.message'),
        color: 'red',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    navigate({ to: '/categories/rules' });
  };

  return (
    <FormScreen
      eyebrow={t('screens.rules.eyebrow', 'Rules')}
      title={t('screens.rules.create.title', 'New rule')}
      description={t(
        'screens.rules.create.intro.description',
        'Define the transaction details to match, then choose the category Guallet should assign.',
      )}
      formId={RULE_FORM_ID}
      onClose={handleCancel}
      submitLabel={t('screens.rules.create.submitButton.label', 'Create rule')}
      isSubmitting={isSubmitting}
      isSubmitDisabled={!isValid}
      aside={
        <FormHintCard
          title={t(
            'screens.rules.form.footerHint',
            'Rules apply to new matching transactions.',
          )}
        >
          {t(
            'screens.rules.form.hint.description',
            'Existing transactions keep their category. Rules run before category suggestions.',
          )}
        </FormHintCard>
      }
    >
      <RuleForm
        id={RULE_FORM_ID}
        fieldDefinitions={fieldDefinitions}
        patternProblems={patternProblems}
        onSubmit={handleSubmit}
        onValidityChange={setIsValid}
      />
    </FormScreen>
  );
}
