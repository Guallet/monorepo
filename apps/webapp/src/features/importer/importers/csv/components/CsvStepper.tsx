import { Stepper, StepperProps } from '@mantine/core';
import { useTranslation } from 'react-i18next';

interface CsvStepperProps extends Omit<
  StepperProps,
  'children' | 'active' | 'onStepClick'
> {
  activeStep: number;
  onStepClick?: (stepIndex: number) => void;
}

export function CsvStepper({
  activeStep,
  onStepClick,
  ...props
}: Readonly<CsvStepperProps>) {
  const { t } = useTranslation();

  const shouldAllowSelectStep = (step: number): boolean => {
    return step < activeStep;
  };

  return (
    <Stepper
      {...props}
      active={activeStep}
      onStepClick={(stepIndex: number) => {
        if (onStepClick) {
          // Only enable navigating to a previous step, not in the future steps
          if (stepIndex < activeStep) {
            onStepClick(stepIndex);
          }
        }
      }}
    >
      <Stepper.Step
        label={t('screens.importer.csv.steps.upload.label', 'Upload')}
        description={t(
          'screens.importer.csv.steps.upload.description',
          'CSV file',
        )}
        allowStepSelect={shouldAllowSelectStep(0)}
      />
      <Stepper.Step
        label={t('screens.importer.csv.steps.fields.label', 'Map fields')}
        description={t(
          'screens.importer.csv.steps.fields.description',
          'Column mapping',
        )}
        allowStepSelect={shouldAllowSelectStep(1)}
      />
      <Stepper.Step
        label={t('screens.importer.csv.steps.accounts.label', 'Accounts')}
        description={t(
          'screens.importer.csv.steps.accounts.description',
          'Account mapping',
        )}
        allowStepSelect={shouldAllowSelectStep(2)}
      />
      <Stepper.Step
        label={t('screens.importer.csv.steps.categories.label', 'Categories')}
        description={t(
          'screens.importer.csv.steps.categories.description',
          'Category mapping',
        )}
        allowStepSelect={shouldAllowSelectStep(3)}
      />
      <Stepper.Step
        label={t('screens.importer.csv.steps.review.label', 'Review')}
        description={t(
          'screens.importer.csv.steps.review.description',
          'Final review',
        )}
        allowStepSelect={shouldAllowSelectStep(4)}
      />
    </Stepper>
  );
}
