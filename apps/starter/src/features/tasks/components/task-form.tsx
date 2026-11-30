'use client';

import { applySubmitError, toSubmitError } from '@athene-x/whimui/form';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/components/athene-x/button';
import { Form } from '@/components/form/form';
import { useAppForm } from '@/hooks/use-app-form';

import { saveTaskMutation } from '../queries';
import { createTaskInputSchema, type Task } from '../schemas';

export function TaskForm({ task, onClose }: { task?: Task; onClose: () => void }) {
  const t = useTranslations('tasks');
  const mutation = useMutation(saveTaskMutation());
  const [submitError, setSubmitError] = useState<string>();
  const schema = createTaskInputSchema({ title: t('invalidTitle') });
  const form = useAppForm({
    defaultValues: { title: task?.title ?? '', completed: task?.completed ?? false },
    validators: { onChange: schema },
    onSubmit: async ({ value, formApi }) => {
      setSubmitError(undefined);
      try {
        await mutation.mutateAsync({ id: task?.id, input: schema.parse(value) });
        onClose();
      } catch (error) {
        const result = toSubmitError<'title'>(error, t('failed'), {
          'Tasks.DuplicateTitle': { field: 'title', message: t('duplicate') },
          'Tasks.InvalidInput': { field: 'title', message: t('invalidTitle') },
        });
        setSubmitError(applySubmitError(formApi, result));
      }
    },
  });

  return (
    <Form form={form} className="panel flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{task ? t('edit') : t('add')}</h2>
      <form.AppField name="title">
        {(field) => <field.TextField label={t('name')} maxLength={120} required />}
      </form.AppField>
      <form.AppField name="completed">
        {(field) => <field.SwitchField label={t('completed')} />}
      </form.AppField>
      {submitError && (
        <p role="alert" className="text-sm text-destructive">
          {submitError}
        </p>
      )}
      <div className="actions">
        <form.SubmitButton submittingText={t('saving')}>{t('save')}</form.SubmitButton>
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          {t('cancel')}
        </Button>
      </div>
    </Form>
  );
}
