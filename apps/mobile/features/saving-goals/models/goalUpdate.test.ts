import { FormApi } from '@tanstack/react-form';
import { describe, expect, it } from 'vitest';
import { editedGoalFields } from './goalUpdate';

const stored = {
  name: 'Trip',
  description: 'Beach',
  targetDate: new Date(2031, 4, 20) as Date | null,
};

function openForm(defaultValues = stored) {
  let sent: ReturnType<typeof editedGoalFields> | undefined;
  const form = new FormApi({
    defaultValues,
    onSubmit: ({ value, formApi }) => {
      sent = editedGoalFields(
        value,
        (field) => formApi.getFieldMeta(field)?.isDirty ?? false,
      );
    },
  });
  form.mount();
  const submit = async () => {
    await form.handleSubmit();
    return sent;
  };
  return { form, submit };
}

describe('editedGoalFields', () => {
  it('leaves out the description and date when only the name changed', async () => {
    const { form, submit } = openForm();
    form.setFieldValue('name', 'Long trip');
    expect(await submit()).toEqual({});
  });

  it('leaves them out when a newer goal arrives after the name changed', async () => {
    const { form, submit } = openForm();
    form.setFieldValue('name', 'Long trip');
    form.update({
      ...form.options,
      defaultValues: { ...stored, description: 'City', targetDate: null },
    });
    expect(await submit()).toEqual({});
  });

  it('sends an empty description and a null date when they are cleared', async () => {
    const { form, submit } = openForm();
    form.setFieldValue('description', '  ');
    form.setFieldValue('targetDate', null);
    expect(await submit()).toEqual({ description: '', targetDate: null });
  });

  it('sends only the field that changed', async () => {
    const { form, submit } = openForm();
    form.setFieldValue('description', ' City ');
    expect(await submit()).toEqual({ description: 'City' });

    const other = openForm({ ...stored, targetDate: null });
    const targetDate = new Date(Date.UTC(2031, 5, 1, 23, 59, 59, 999));
    other.form.setFieldValue('targetDate', targetDate);
    expect(await other.submit()).toEqual({ targetDate });
  });
});
