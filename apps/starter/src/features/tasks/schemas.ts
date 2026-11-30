import { z } from 'zod';

export function createTaskInputSchema(messages: { title: string } = { title: 'Invalid title' }) {
  return z.object({
    title: z.string().trim().min(1, messages.title).max(120, messages.title),
    completed: z.boolean(),
  });
}

export const taskInputSchema = createTaskInputSchema();

export type TaskInput = z.infer<typeof taskInputSchema>;
export type Task = TaskInput & { id: string };
