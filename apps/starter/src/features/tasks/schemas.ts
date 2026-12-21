import type { ListQueryParams } from '@athene-x/whimui/list-query';
import { z } from 'zod';

export function createTaskInputSchema(messages: { title: string } = { title: 'Invalid title' }) {
  return z.object({
    title: z.string().trim().min(1, messages.title).max(120, messages.title),
    completed: z.boolean(),
  });
}

export const taskInputSchema = createTaskInputSchema();

export type TaskInput = z.infer<typeof taskInputSchema>;
/** `dueDate` is an ISO date (`YYYY-MM-DD`) kept by the API; the form does not edit it. */
export type Task = TaskInput & { id: string; dueDate: string | null };

export type TaskSortField = 'title' | 'dueDate';
export type TaskFilterField = 'completed';
export type TaskRangeField = 'dueDate';
export type TaskListParams = ListQueryParams<TaskSortField, TaskFilterField | TaskRangeField>;
