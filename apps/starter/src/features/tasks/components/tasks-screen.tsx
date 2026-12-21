'use client';

import { describeError } from '@athene-x/whimui/api';
import {
  useListQuery,
  useListTable,
  type ColumnDef,
  type ListTableFeatures,
} from '@athene-x/whimui/list-query';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';

import { fromIsoDate } from '@athene-x/whimui/i18n';
import { useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/athene-x/alert-dialog';
import { Badge } from '@/components/athene-x/badge';
import { Button } from '@/components/athene-x/button';
import { ErrorAlert } from '@/components/feedback/error-alert';
import { LoadError } from '@/components/feedback/load-error';
import { ListDateRangeFilter } from '@/components/list/list-date-range-filter';
import { ListFilterSelect } from '@/components/list/list-filter-select';
import { ListSearchInput } from '@/components/list/list-search-input';
import { ListTable } from '@/components/list/list-table';
import { RowActions } from '@/components/list/row-actions';
import { useListUrl } from '@/hooks/use-list-url';

import { deleteTaskMutation, tasksQuery } from '../queries';
import type { Task, TaskFilterField, TaskRangeField, TaskSortField } from '../schemas';
import { TaskForm } from './task-form';

export function TasksScreen() {
  const t = useTranslations('tasks');
  const format = useFormatter();
  const list = useListQuery<TaskSortField, TaskFilterField, TaskRangeField>({
    size: 10,
    sort: { field: 'title' },
    sortFields: ['title', 'dueDate'],
    filterFields: ['completed'],
    rangeFields: ['dueDate'],
    url: useListUrl(),
  });
  const query = useQuery(tasksQuery(list.params));
  const removal = useMutation(deleteTaskMutation());
  const [editor, setEditor] = useState<Task | 'new' | null>(null);
  const [removing, setRemoving] = useState<Task | null>(null);

  const columns: ColumnDef<ListTableFeatures, Task>[] = [
    { accessorKey: 'title', header: t('name') },
    {
      accessorKey: 'dueDate',
      header: t('dueDate'),
      cell: ({ row }) => {
        const date = fromIsoDate(row.original.dueDate);
        return date ? format.dateTime(date, { dateStyle: 'medium' }) : t('noDueDate');
      },
    },
    {
      accessorKey: 'completed',
      header: t('status'),
      enableSorting: false,
      cell: ({ row }) =>
        row.original.completed ? (
          <Badge variant="success">{t('completed')}</Badge>
        ) : (
          <Badge variant="neutral">{t('pending')}</Badge>
        ),
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">{t('edit')}</span>,
      enableSorting: false,
      meta: { pinned: 'end' },
      cell: ({ row }) => (
        <RowActions
          label={t('actions', { title: row.original.title })}
          actions={[
            {
              key: 'edit',
              icon: <IconPencil aria-hidden />,
              label: t('edit'),
              disabled: query.isPlaceholderData,
              onSelect: () => setEditor(row.original),
            },
            {
              key: 'remove',
              icon: <IconTrash aria-hidden />,
              label: t('remove'),
              destructive: true,
              separator: true,
              disabled: removal.isPending || query.isPlaceholderData,
              onSelect: () => setRemoving(row.original),
            },
          ]}
        />
      ),
    },
  ];

  const table = useListTable({
    list,
    columns,
    result: query.data,
    isPlaceholderData: query.isPlaceholderData,
  });

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('demo')}</p>
      </div>
      {editor !== null && (
        <TaskForm
          key={editor === 'new' ? 'new' : editor.id}
          task={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(null)}
        />
      )}
      {removal.isError && <ErrorAlert message={describeError(removal.error, {}, t('failed'))} />}
      {query.isError ? (
        <LoadError
          error={query.error}
          action={
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              {t('retry')}
            </Button>
          }
        />
      ) : (
        <ListTable
          table={table}
          label={t('title')}
          isLoading={query.isPending}
          empty={t('empty')}
          toolbar={
            <div className="flex flex-wrap items-center gap-3">
              <ListSearchInput list={list} label={t('search')} className="max-w-xs" />
              <ListFilterSelect
                list={list}
                field="completed"
                label={t('status')}
                allLabel={t('allStatuses')}
                options={[
                  { value: 'false', label: t('pending') },
                  { value: 'true', label: t('completed') },
                ]}
                className="w-40"
              />
              <ListDateRangeFilter list={list} field="dueDate" label={t('dueDateRange')} />
              <Button className="ms-auto" onClick={() => setEditor('new')}>
                <IconPlus aria-hidden /> {t('add')}
              </Button>
            </div>
          }
        />
      )}
      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('confirmDelete')}</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (removing) await removal.mutateAsync(removing.id).catch(() => undefined);
                setRemoving(null);
              }}
            >
              {t('remove')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
