import { useFocusedLayout } from '@/components/Layout/FocusedLayoutContext';
import {
  ActionIcon,
  Box,
  BoxProps,
  Button,
  LoadingOverlay,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useTheme } from '@guallet/ui-react';
import { IconX } from '@tabler/icons-react';
import { FormEventHandler, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import classes from './FormScreen.module.css';

interface FormScreenProps extends BoxProps {
  /** Section the form belongs to, such as "Budgets". */
  eyebrow: string;
  title: string;
  description?: ReactNode;
  /**
   * Leave out, with `submitLabel`, for content that brings its own forms and
   * buttons, such as a wizard: the screen then renders no form or submit.
   */
  onSubmit?: FormEventHandler<HTMLFormElement>;
  /**
   * Id of a form inside `children` that owns its own submit handling. The
   * screen's Save buttons then submit that form instead of wrapping one.
   */
  formId?: string;
  /** Leaves the form without saving: the close button and Cancel. */
  onClose: () => void;
  submitLabel?: string;
  cancelLabel?: string;
  isSubmitting?: boolean;
  isSubmitDisabled?: boolean;
  isLoading?: boolean;
  /** Preview and help cards shown beside the form on wide screens. */
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * Full-window form page. The app's navigation is hidden while it is open.
 * A top bar holds close, title and the form's actions, so saving never needs
 * a scroll. Wide screens show `aside` beside the form; phones drop it and pin
 * the submit button to the bottom of the screen.
 */
export function FormScreen({
  eyebrow,
  title,
  description,
  onSubmit,
  formId,
  onClose,
  submitLabel,
  cancelLabel,
  isSubmitting = false,
  isSubmitDisabled = false,
  isLoading = false,
  aside,
  children,
  ...props
}: Readonly<FormScreenProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  useFocusedLayout();

  const hasSubmit = (!!onSubmit || !!formId) && !!submitLabel;
  const wrapsForm = hasSubmit && !formId;
  const submitButtonProps = {
    type: 'submit' as const,
    form: formId,
    loading: isSubmitting,
    disabled: isSubmitDisabled || isLoading,
  };

  const content = (
    <>
      <header className={classes.topBar}>
        <ActionIcon
          variant="subtle"
          color="gray"
          size={spacing.xxl}
          onClick={onClose}
          aria-label={t('components.formScreen.close', 'Close')}
        >
          <IconX size={20} />
        </ActionIcon>
        <div className={classes.titles}>
          <Text className="gu-eyebrow" lh={1.3} visibleFrom="sm">
            {eyebrow}
          </Text>
          <Text fw={600} truncate>
            {title}
          </Text>
        </div>
        {hasSubmit && (
          <div className={classes.actions}>
            <Button variant="default" onClick={onClose}>
              {cancelLabel ?? t('common.actions.cancel', 'Cancel')}
            </Button>
            <Button {...submitButtonProps}>{submitLabel}</Button>
          </div>
        )}
      </header>

      <div className={classes.body} data-with-aside={!!aside || undefined}>
        <LoadingOverlay
          visible={isLoading}
          zIndex={50}
          overlayProps={{ blur: 2 }}
        />
        <Stack gap={4} mb="xl" visibleFrom="sm">
          <Title order={1}>{title}</Title>
          {description && <Text c="dimmed">{description}</Text>}
        </Stack>
        <div className={classes.columns}>
          <Stack gap="lg" className={classes.main}>
            {children}
          </Stack>
          {aside && (
            <Stack gap="md" className={classes.aside}>
              {aside}
            </Stack>
          )}
        </div>
      </div>

      {hasSubmit && (
        <div className={classes.bottomBar}>
          <Button {...submitButtonProps} fullWidth size="lg">
            {submitLabel}
          </Button>
        </div>
      )}
    </>
  );

  return wrapsForm ? (
    <Box
      component="form"
      className={classes.root}
      onSubmit={onSubmit}
      {...props}
    >
      {content}
    </Box>
  ) : (
    <Box className={classes.root} {...props}>
      {content}
    </Box>
  );
}
