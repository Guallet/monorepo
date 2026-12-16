import {
  Accordion,
  Alert,
  Button,
  Divider,
  Group,
  PasswordInput,
  Select,
  Slider,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { z } from 'zod';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@guallet/ui-react';
import {
  CreateDecisionConnectionRequest,
  DecisionAuthType,
  DecisionConnectionDto,
  DecisionTestDto,
} from '@guallet/api-client';
import {
  IconCircleCheck,
  IconCircleX,
  IconShieldLock,
} from '@tabler/icons-react';
import { useConnectionStatusText } from '../hooks/useConnectionStatusText';
import { FormSection } from './FormSection';

interface DecisionConnectionFormProps {
  connection: DecisionConnectionDto | null;
  isSaving: boolean;
  isTesting: boolean;
  onSave: (request: CreateDecisionConnectionRequest) => void;
  onTestDraft: (
    request: CreateDecisionConnectionRequest,
  ) => Promise<DecisionTestDto>;
  onCancel: () => void;
}

const credentialFields: Partial<
  Record<DecisionAuthType, 'apiKey' | 'headerValue' | 'clientSecret'>
> = {
  bearer: 'apiKey',
  header: 'headerValue',
  basic: 'clientSecret',
};

export function DecisionConnectionForm({
  connection,
  isSaving,
  isTesting,
  onSave,
  onTestDraft,
  onCancel,
}: Readonly<DecisionConnectionFormProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { describeStatus } = useConnectionStatusText();
  const [testResult, setTestResult] = useState<DecisionTestDto | null>(null);
  // Bumped on every edit, so a slow test cannot report on values since changed.
  const draftRevision = useRef(0);
  const isEditing = connection !== null;

  const required = t('classification.validation.required', 'Required');
  const schema = z
    .object({
      displayName: z.string().trim().min(1, required).max(80),
      baseUrl: z
        .url(t('classification.validation.url', 'Enter a valid API URL'))
        .max(2048),
      model: z.string().trim().min(1, required).max(100),
      authType: z.enum(['none', 'bearer', 'header', 'basic']),
      authHeaderName: z.string(),
      secret: z.string().max(4096),
      clientId: z.string().max(1024),
      minConfidence: z.number().min(0).max(1),
      minMargin: z.number().min(0).max(1),
      sendNotes: z.boolean(),
    })
    .superRefine((values, context) => {
      // A new credential is needed unless one is saved for this type and
      // address: the API never sends a saved secret to a different address.
      const keepsSavedCredential =
        connection?.hasCredentials &&
        connection.authType === values.authType &&
        connection.baseUrl === values.baseUrl;
      if (
        values.authType !== 'none' &&
        !values.secret &&
        !keepsSavedCredential
      ) {
        context.addIssue({
          code: 'custom',
          path: ['secret'],
          message: required,
        });
      }
      if (
        values.authType === 'basic' &&
        !values.clientId &&
        !keepsSavedCredential
      ) {
        context.addIssue({
          code: 'custom',
          path: ['clientId'],
          message: required,
        });
      }
      if (
        values.authType === 'header' &&
        !/^x-[a-z0-9-]*(key|token)$/i.test(values.authHeaderName)
      ) {
        context.addIssue({
          code: 'custom',
          path: ['authHeaderName'],
          message: t(
            'classification.headerHelp',
            'Use an x- header ending in key or token, such as x-api-key.',
          ),
        });
      }
    });

  const form = useForm({
    initialValues: {
      displayName: connection?.displayName ?? '',
      baseUrl: connection?.baseUrl ?? '',
      model: connection?.model ?? 'jev-latest',
      authType: connection?.authType ?? ('none' as DecisionAuthType),
      authHeaderName: connection?.authHeaderName ?? 'x-api-key',
      secret: '',
      clientId: '',
      minConfidence: connection?.minConfidence ?? 0.7,
      minMargin: connection?.minMargin ?? 0.1,
      sendNotes: connection?.sendNotes ?? false,
    },
    validate: zod4Resolver(schema),
    onValuesChange: () => {
      draftRevision.current += 1;
      setTestResult(null);
    },
  });

  function request(): CreateDecisionConnectionRequest {
    const { secret, clientId, authHeaderName, ...values } = form.values;
    const credentialField = credentialFields[values.authType];
    return {
      ...values,
      displayName: values.displayName.trim(),
      model: values.model.trim(),
      isActive: connection?.isActive ?? true,
      ...(values.authType === 'header' ? { authHeaderName } : {}),
      ...(clientId ? { clientId } : {}),
      ...(secret && credentialField ? { [credentialField]: secret } : {}),
    };
  }

  async function handleTest() {
    if (form.validate().hasErrors) return;
    const revision = draftRevision.current;
    let result: DecisionTestDto;
    try {
      result = await onTestDraft(request());
    } catch {
      result = { ok: false, status: 'unavailable' };
    }
    if (revision === draftRevision.current) setTestResult(result);
  }

  const percent = (value: number) => `${Math.round(value * 100)}%`;
  const keepsCredential =
    connection?.hasCredentials &&
    connection.authType === form.values.authType &&
    connection.baseUrl === form.values.baseUrl;
  const willTest = connection?.isActive ?? true;

  function saveLabel() {
    if (!isEditing) return t('classification.connect', 'Connect service');
    // A paused connection is saved without contacting the service.
    return willTest
      ? t('classification.saveChanges', 'Save and test')
      : t('classification.savePaused', 'Save changes');
  }

  return (
    <form onSubmit={form.onSubmit(() => onSave(request()))}>
      <Stack gap={spacing.lg}>
        <FormSection
          title={t('classification.form.serviceTitle', 'Service')}
          description={t(
            'classification.form.serviceDescription',
            'The Jev-compatible decision service that scores your categories.',
          )}
        >
          <TextInput
            label={t('classification.name', 'Connection name')}
            placeholder={t(
              'classification.namePlaceholder',
              'My decision service',
            )}
            required
            {...form.getInputProps('displayName')}
          />
          <TextInput
            label={t('classification.url', 'API base URL')}
            description={t(
              'classification.urlHelp',
              'Enter the base URL ending in /v1.',
            )}
            placeholder="https://decisions.example.com/v1"
            required
            {...form.getInputProps('baseUrl')}
          />
          <TextInput
            label={t('classification.model', 'Model')}
            required
            {...form.getInputProps('model')}
          />
        </FormSection>

        <Divider />

        <FormSection
          title={t('classification.auth.label', 'Authentication')}
          description={t(
            'classification.form.authDescription',
            'Credentials are encrypted and never shown again after saving.',
          )}
        >
          <Select
            label={t('classification.auth.method', 'Method')}
            allowDeselect={false}
            data={[
              { value: 'none', label: t('classification.auth.none', 'None') },
              {
                value: 'bearer',
                label: t('classification.auth.bearer', 'Bearer token'),
              },
              {
                value: 'header',
                label: t('classification.auth.header', 'API key header'),
              },
              {
                value: 'basic',
                label: t('classification.auth.basic', 'Username and password'),
              },
            ]}
            {...form.getInputProps('authType')}
          />
          {form.values.authType === 'header' && (
            <TextInput
              label={t('classification.header', 'Header name')}
              description={t(
                'classification.headerHelp',
                'Use an x- header ending in key or token, such as x-api-key.',
              )}
              {...form.getInputProps('authHeaderName')}
            />
          )}
          {form.values.authType === 'basic' && (
            <TextInput
              label={t('classification.username', 'Username')}
              autoComplete="off"
              placeholder={
                keepsCredential
                  ? t('classification.secretSaved', 'Saved')
                  : undefined
              }
              {...form.getInputProps('clientId')}
            />
          )}
          {form.values.authType !== 'none' && (
            <PasswordInput
              label={
                form.values.authType === 'basic'
                  ? t('classification.password', 'Password')
                  : t('classification.secret', 'Credential')
              }
              autoComplete="new-password"
              placeholder={
                keepsCredential
                  ? t('classification.secretHint', 'Saved, ending {{hint}}', {
                      hint: connection?.credentialHint ?? '',
                    })
                  : undefined
              }
              description={
                keepsCredential
                  ? t(
                      'classification.secretKeep',
                      'Leave empty to keep the saved credential.',
                    )
                  : undefined
              }
              {...form.getInputProps('secret')}
            />
          )}
        </FormSection>

        <Divider />

        <FormSection
          title={t('classification.form.privacyTitle', 'Privacy')}
          description={t(
            'classification.form.privacyDescription',
            'Only what is listed here leaves Guallet.',
          )}
        >
          <Alert
            variant="light"
            color="primary"
            radius="md"
            icon={<IconShieldLock size={20} strokeWidth={1.5} />}
          >
            {t(
              'classification.privacy',
              'For uncategorised transactions, Guallet sends the description, currency, whether money came in or went out, and your category names. Card numbers, IBANs, email addresses and long numbers are masked first. Suggestions never change a transaction until you accept them.',
            )}
          </Alert>
          <Switch
            label={t('classification.notes', 'Share transaction notes')}
            description={t(
              'classification.notesHelp',
              'Notes can improve suggestions but may contain personal details.',
            )}
            {...form.getInputProps('sendNotes', { type: 'checkbox' })}
          />
        </FormSection>

        <Accordion variant="contained" radius="md">
          <Accordion.Item value="quality">
            <Accordion.Control>
              <Stack gap={2}>
                <Text fw={600} size="sm">
                  {t('classification.form.qualityTitle', 'Suggestion quality')}
                </Text>
                <Text size="xs" c="dimmed">
                  {t(
                    'classification.form.qualitySummary',
                    'Minimum score {{score}} · minimum gap {{gap}}',
                    {
                      score: percent(form.values.minConfidence),
                      gap: percent(form.values.minMargin),
                    },
                  )}
                </Text>
              </Stack>
            </Accordion.Control>
            <Accordion.Panel>
              <Stack gap={spacing.lg} pb={spacing.sm}>
                <Stack gap={spacing.xs}>
                  <Group justify="space-between">
                    <Text size="sm" fw={500}>
                      {t(
                        'classification.threshold',
                        'Minimum suggestion score',
                      )}
                    </Text>
                    <Text
                      size="sm"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {percent(form.values.minConfidence)}
                    </Text>
                  </Group>
                  <Slider
                    min={0}
                    max={1}
                    step={0.05}
                    label={percent}
                    {...form.getInputProps('minConfidence')}
                  />
                  <Text size="xs" c="dimmed">
                    {t(
                      'classification.thresholdHelp',
                      'Higher values show fewer, more certain suggestions.',
                    )}
                  </Text>
                </Stack>
                <Stack gap={spacing.xs}>
                  <Group justify="space-between">
                    <Text size="sm" fw={500}>
                      {t(
                        'classification.margin',
                        'Minimum gap from the next category',
                      )}
                    </Text>
                    <Text
                      size="sm"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {percent(form.values.minMargin)}
                    </Text>
                  </Group>
                  <Slider
                    min={0}
                    max={0.5}
                    step={0.05}
                    label={percent}
                    {...form.getInputProps('minMargin')}
                  />
                  <Text size="xs" c="dimmed">
                    {t(
                      'classification.marginHelp',
                      'Skips transactions where two categories score almost the same. Scores are provider estimates, not measured accuracy.',
                    )}
                  </Text>
                </Stack>
              </Stack>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>

        {testResult && (
          <Alert
            radius="md"
            variant="light"
            color={testResult.ok ? 'success' : 'error'}
            icon={
              testResult.ok ? (
                <IconCircleCheck size={20} strokeWidth={1.5} />
              ) : (
                <IconCircleX size={20} strokeWidth={1.5} />
              )
            }
            title={
              testResult.ok
                ? t('classification.testOk', 'Connection test passed')
                : t('classification.testFailed', 'Connection test failed')
            }
            role="status"
          >
            {describeStatus(testResult.status)}
          </Alert>
        )}

        <Group justify="space-between" gap={spacing.sm}>
          <Button variant="subtle" onClick={onCancel} disabled={isSaving}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Group gap={spacing.sm}>
            <Button
              variant="default"
              loading={isTesting}
              disabled={isSaving}
              onClick={() => void handleTest()}
            >
              {t('classification.test', 'Test connection')}
            </Button>
            <Button type="submit" loading={isSaving} disabled={isTesting}>
              {saveLabel()}
            </Button>
          </Group>
        </Group>
      </Stack>
    </form>
  );
}
