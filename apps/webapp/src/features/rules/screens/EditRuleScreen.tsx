import { FormHintCard } from '@/components/Forms/FormHintCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { RuleForm, RuleFormData } from '@/features/rules/components/RuleForm';
import {
  PatternProblems,
  patternProblemsOf,
  readPatternProblems,
} from '@/features/rules/models/patternProblems';
import {
  useFieldDefinitions,
  useRule,
  useRuleMutations,
} from '@guallet/api-react';
import { Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const RULE_FORM_ID = 'edit-rule-form';

interface EditRuleScreenProps {
  id: string;
}

export function EditRuleScreen({ id }: Readonly<EditRuleScreenProps>) {
  const { t } = useTranslation();
  const { rule, isLoading: isRuleLoading } = useRule(id);
  const { fieldDefinitions, isLoading: isFieldsLoading } =
    useFieldDefinitions();
  const { updateRuleMutation } = useRuleMutations();

  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValid, setIsValid] = useState(false);
  const [patternProblems, setPatternProblems] = useState<PatternProblems>();

  const initialData: RuleFormData = {
    name: rule?.name ?? '',
    description: rule?.description ?? '',
    resultCategoryId: rule?.resultCategoryId ?? '',
    isActive: rule?.isActive ?? false,
    conditionLogic: rule?.conditionLogic ?? 'and',
    conditions:
      rule?.conditions.map((c) => ({
        id: c.id,
        field: c.field,
        operator: c.operator,
        value: c.value,
      })) ?? [],
  };

  const handleSubmit = async (data: RuleFormData) => {
    try {
      setIsSubmitting(true);

      await updateRuleMutation.mutateAsync({
        id,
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
        title: t('screens.rules.edit.notifications.success.title'),
        message: t('screens.rules.edit.notifications.success.message'),
        color: 'green',
      });
      navigate({ to: '/categories/rules' });
    } catch (error) {
      console.error(error);
      const problems = await readPatternProblems(error, data.conditions);
      if (Object.keys(problems).length > 0) {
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
        return;
      }
      notifications.show({
        title: t('screens.rules.edit.notifications.error.title'),
        message: t('screens.rules.edit.notifications.error.message'),
        color: 'red',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    navigate({ to: '/categories/rules' });
  };

  const isLoading = isRuleLoading || isFieldsLoading;

  if (!isRuleLoading && !rule) {
    return (
      <BaseScreen title={t('screens.rules.edit.title', 'Edit rule')}>
        <Text c="dimmed">
          {t('screens.rules.edit.notFound', 'Rule not found.')}
        </Text>
      </BaseScreen>
    );
  }

  return (
    <FormScreen
      eyebrow={t('screens.rules.eyebrow', 'Rules')}
      title={t('screens.rules.edit.title', 'Edit rule')}
      formId={RULE_FORM_ID}
      onClose={handleCancel}
      submitLabel={t('screens.rules.edit.submitButton.label', 'Save changes')}
      isSubmitting={isSubmitting}
      isSubmitDisabled={!isValid}
      isLoading={isLoading}
      aside={
        <FormHintCard
          title={t('screens.rules.edit.intro.title', 'Review rule behaviour')}
        >
          {t(
            'screens.rules.edit.intro.description',
            'Changes apply to future matching transactions. Existing transactions are not recategorised automatically.',
          )}
        </FormHintCard>
      }
    >
      {!isLoading && rule && (
        <RuleForm
          key={rule.id}
          id={RULE_FORM_ID}
          initialData={initialData}
          fieldDefinitions={fieldDefinitions ?? []}
          patternProblems={
            patternProblems ?? patternProblemsOf(rule.conditions)
          }
          onSubmit={handleSubmit}
          onValidityChange={setIsValid}
        />
      )}
    </FormScreen>
  );
}
