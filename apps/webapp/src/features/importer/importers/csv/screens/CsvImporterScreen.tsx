import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Dropzone, FileWithPath } from '@mantine/dropzone';
import {
  Container,
  Group,
  rem,
  Text,
  Title,
  Stack,
  Paper,
  List,
  ThemeIcon,
  Alert,
} from '@mantine/core';
import {
  IconFileTypeCsv,
  IconUpload,
  IconX,
  IconCheck,
  IconInfoCircle,
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { CsvStepper } from '../components/CsvStepper';
import { CSV_ACCEPT, isCsvFile } from '../models/csvFile';
import { parseCsv } from '../models/csvParseError';
import { useCsvActions } from '../state/csvState';

export function CsvImporterScreen() {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { reset, setCsvInfo } = useCsvActions();
  const navigate = useNavigate();

  async function readFile(file: FileWithPath) {
    try {
      setIsLoading(true);
      setError(null);
      reset();
      const fileContent = await file.text();
      const {
        result: { data, meta },
        error: parseError,
      } = parseCsv(t, fileContent);

      if (parseError) {
        setError(parseError);
        return;
      }

      if (!meta.fields || meta.fields.length === 0) {
        setError(
          t(
            'screens.importer.csv.upload.errors.empty',
            'CSV file appears to be empty or has no headers',
          ),
        );
        return;
      }

      setCsvInfo({
        data: data,
        properties: meta.fields ?? [],
      });

      navigate({
        to: '/importer/csv/properties',
      });
    } catch (e) {
      console.error("It's not possible to read the file", e);
      setError(
        t(
          'screens.importer.csv.upload.errors.unreadable',
          "Failed to read the CSV file. Please ensure it's a valid CSV format.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Container size="md" py="xl">
      <Stack gap="xl">
        <Stack gap="xs">
          <Title order={2}>
            {t('screens.importer.csv.upload.title', 'Import CSV file')}
          </Title>
          <Text c="dimmed" size="sm">
            {t(
              'screens.importer.csv.upload.description',
              "Upload your transaction data in CSV format. We'll help you map the fields and import everything automatically.",
            )}
          </Text>
          <CsvStepper activeStep={0} />
        </Stack>

        {error && (
          <Alert
            icon={<IconInfoCircle size={16} />}
            title={t('screens.importer.csv.upload.errors.title', 'Error')}
            color="red"
            withCloseButton
            onClose={() => setError(null)}
          >
            {error}
          </Alert>
        )}

        <Paper shadow="xs" p="xl" withBorder>
          <Dropzone
            inputProps={{
              'aria-label': t(
                'screens.importer.csv.upload.dropzone.title',
                'Drag CSV file here or click to select',
              ),
            }}
            onDrop={(files) => {
              void readFile(files[0]);
            }}
            onReject={(files) => {
              const rejection = files[0];
              if (rejection.errors[0]?.code === 'file-too-large') {
                setError(
                  t(
                    'screens.importer.csv.upload.errors.tooLarge',
                    'File is too large. Maximum size is 5 MB.',
                  ),
                );
              } else if (rejection.errors[0]?.code === 'file-invalid-type') {
                setError(
                  t(
                    'screens.importer.csv.upload.errors.invalidType',
                    'Invalid file type. Please upload a CSV file.',
                  ),
                );
              }
            }}
            maxSize={5 * 1024 ** 2}
            accept={CSV_ACCEPT}
            // Runs before the one-file limit, so a file that is not CSV does
            // not take the place of a CSV file dropped with it.
            validator={(file) =>
              isCsvFile(file)
                ? null
                : { code: 'file-invalid-type', message: 'Not a CSV file' }
            }
            maxFiles={1}
            multiple={false}
            loading={isLoading}
          >
            <Group
              justify="center"
              gap="xl"
              mih={220}
              style={{ pointerEvents: 'none' }}
            >
              <Dropzone.Accept>
                <IconUpload
                  style={{
                    width: rem(52),
                    height: rem(52),
                    color: 'var(--mantine-color-blue-6)',
                  }}
                  stroke={1.5}
                />
              </Dropzone.Accept>
              <Dropzone.Reject>
                <IconX
                  style={{
                    width: rem(52),
                    height: rem(52),
                    color: 'var(--mantine-color-red-6)',
                  }}
                  stroke={1.5}
                />
              </Dropzone.Reject>
              <Dropzone.Idle>
                <IconFileTypeCsv
                  style={{
                    width: rem(52),
                    height: rem(52),
                    color: 'var(--mantine-color-dimmed)',
                  }}
                  stroke={1.5}
                />
              </Dropzone.Idle>

              <div>
                <Text size="xl" inline fw={500}>
                  {t(
                    'screens.importer.csv.upload.dropzone.title',
                    'Drag CSV file here or click to select',
                  )}
                </Text>
                <Text size="sm" c="dimmed" inline mt={7}>
                  {t(
                    'screens.importer.csv.upload.dropzone.maxSize',
                    'File should not exceed 5 MB',
                  )}
                </Text>
              </div>
            </Group>
          </Dropzone>
        </Paper>

        <Paper p="md" withBorder>
          <Stack gap="sm">
            <Text fw={500} size="sm">
              {t(
                'screens.importer.csv.upload.requirements.title',
                'CSV requirements:',
              )}
            </Text>
            <List
              spacing="xs"
              size="sm"
              center
              icon={
                <ThemeIcon color="teal" size={20} radius="xl">
                  <IconCheck style={{ width: rem(12), height: rem(12) }} />
                </ThemeIcon>
              }
            >
              <List.Item>
                {t(
                  'screens.importer.csv.upload.requirements.headers',
                  'First row should contain column headers',
                )}
              </List.Item>
              <List.Item>
                {t(
                  'screens.importer.csv.upload.requirements.columns',
                  'Must include date and amount columns',
                )}
              </List.Item>
              <List.Item>
                {t(
                  'screens.importer.csv.upload.requirements.format',
                  'Supported formats: .csv files only',
                )}
              </List.Item>
              <List.Item>
                {t(
                  'screens.importer.csv.upload.requirements.maxSize',
                  'Maximum file size: 5 MB',
                )}
              </List.Item>
            </List>
          </Stack>
        </Paper>
      </Stack>
    </Container>
  );
}
