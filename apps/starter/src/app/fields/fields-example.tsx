'use client';

import { ApiError, apiErrorBody } from '@athene-x/whimui/api';
import { applySubmitError, toSubmitError } from '@athene-x/whimui/form';
import { useState } from 'react';
import { z } from 'zod';

import { Form } from '@/components/form/form';
import { useAppForm } from '@/hooks/use-app-form';

const schema = z
  .object({
    name: z.string().trim().min(3, 'Name needs at least 3 characters'),
    amount: z.number({ error: 'Enter an amount' }).min(1, 'Amount must be at least 1'),
    phone: z.string().length(10, 'Phone needs 10 digits'),
    owner: z.string().min(1, 'Pick an owner'),
    channels: z.array(z.string()).min(1, 'Pick at least one channel'),
    priority: z.string().min(1, 'Pick a priority'),
    notify: z.boolean(),
    start: z.string().min(1, 'Pick a start date'),
    end: z.string().min(1, 'Pick an end date'),
  })
  .refine((value) => !value.start || !value.end || value.start <= value.end, {
    path: ['end'],
    message: 'End must be on or after start',
  });

const PEOPLE = [
  { value: 'u-1', label: 'Ann' },
  { value: 'u-2', label: 'Boon' },
  { value: 'u-3', label: 'Chai' },
];

const CHANNELS = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'line', label: 'LINE' },
];

const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'high', label: 'High' },
];

export function FieldsExample() {
  const [search, setSearch] = useState('');
  const [submitError, setSubmitError] = useState<string>();
  const [submitted, setSubmitted] = useState<unknown>();
  const people = PEOPLE.filter((person) =>
    person.label.toLowerCase().includes(search.toLowerCase()),
  );

  const form = useAppForm({
    defaultValues: {
      name: '',
      amount: 10 as number | undefined,
      phone: '',
      owner: 'u-99',
      channels: [] as string[],
      priority: '',
      notify: false,
      start: '',
      end: '',
    },
    validators: { onChange: schema },
    onSubmit: async ({ value, formApi }) => {
      setSubmitError(undefined);
      try {
        if (value.name.trim() === 'taken') {
          throw new ApiError(409, apiErrorBody('Fields.DuplicateName', 'Duplicate'));
        }
        if (value.name.trim() === 'boom') {
          throw new ApiError(500, apiErrorBody('Fields.Unexpected', 'Server exploded'));
        }
        setSubmitted(value);
      } catch (error) {
        const result = toSubmitError<'name'>(error, 'Something went wrong', {
          'Fields.DuplicateName': { field: 'name', message: 'That name is taken' },
        });
        setSubmitError(applySubmitError(formApi, result));
      }
    },
  });

  return (
    <Form form={form} className="flex max-w-xl flex-col gap-6">
      <h1 className="text-xl font-semibold">Field examples</h1>
      <form.AppField name="name">
        {(field) => <field.TextField label="Name" description="Shown to the team" required />}
      </form.AppField>
      <form.AppField name="amount">
        {(field) => (
          <field.NumberField
            label="Amount"
            description="Whole baht"
            min={0}
            format={{ maximumFractionDigits: 2 }}
          />
        )}
      </form.AppField>
      <form.AppField name="phone">
        {(field) => <field.MaskedField label="Phone" mask="###-###-####" />}
      </form.AppField>
      <form.AppField name="owner">
        {(field) => (
          <field.ComboboxField
            label="Owner"
            options={people}
            selectedOption={{ value: 'u-99', label: 'Dao (archived)' }}
            onSearchChange={setSearch}
          />
        )}
      </form.AppField>
      <form.AppField name="channels">
        {(field) => <field.CheckboxGroupField label="Channels" options={CHANNELS} />}
      </form.AppField>
      <form.AppField name="priority">
        {(field) => <field.RadioGroupField label="Priority" options={PRIORITIES} />}
      </form.AppField>
      <form.AppField name="notify">
        {(field) => <field.SwitchField label="Notify owner" />}
      </form.AppField>
      <form.DateRangeField names={['start', 'end']} label="Period" description="Inclusive" />
      {submitError && <p role="alert">{submitError}</p>}
      <form.SubmitButton>Save</form.SubmitButton>
      <form.Subscribe selector={(state) => state}>
        {(state) => (
          <pre data-testid="state" className="text-xs">
            {JSON.stringify(
              {
                values: state.values,
                isDirty: state.isDirty,
                dirty: Object.fromEntries(
                  Object.entries(state.fieldMeta).map(([name, meta]) => [name, meta?.isDirty]),
                ),
                touched: Object.fromEntries(
                  Object.entries(state.fieldMeta).map(([name, meta]) => [name, meta?.isTouched]),
                ),
                submitted,
              },
              null,
              2,
            )}
          </pre>
        )}
      </form.Subscribe>
    </Form>
  );
}
