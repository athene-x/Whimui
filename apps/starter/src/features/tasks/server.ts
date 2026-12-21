import 'server-only';

import type { ApiErrorBody } from '@athene-x/whimui/api';

import { taskInputSchema, type Task, type TaskInput } from './schemas';

// Demo storage survives development reloads, but only within this server process.
const state = globalThis as typeof globalThis & { starterTasks?: Map<string, Task> };
const SEED: readonly Omit<Task, 'id'>[] = [
  { title: 'Connect the backend', completed: false, dueDate: '2026-12-24' },
  { title: 'Configure authentication', completed: true, dueDate: '2027-01-15' },
  { title: 'Install app UI components', completed: false, dueDate: '2027-03-01' },
];
const tasks = (state.starterTasks ??= new Map(
  SEED.map((task, i) => {
    const id = String(i + 1);
    return [id, { id, ...task }];
  }),
));

function error(status: number, code: string, description: string) {
  return Response.json({ code, description, errors: null } satisfies ApiErrorBody, { status });
}

async function readInput(request: Request): Promise<TaskInput | Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error(400, 'Tasks.InvalidInput', 'Invalid JSON.');
  }
  const parsed = taskInputSchema.safeParse(body);
  return parsed.success ? parsed.data : error(400, 'Tasks.InvalidInput', 'Invalid task input.');
}

function duplicate(input: TaskInput, id?: string) {
  return [...tasks.values()].some(
    (task) => task.id !== id && task.title.toLowerCase() === input.title.toLowerCase(),
  );
}

export function listTasksResponse(request: Request) {
  const params = new URL(request.url).searchParams;
  const page = Number(params.get('page') ?? 1);
  const size = Number(params.get('size') ?? 20);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(size) ||
    size < 1 ||
    size > 100
  ) {
    return error(400, 'Tasks.InvalidPagination', 'Use a positive page and a size from 1 to 100.');
  }
  const sort = params.get('sort') ?? 'title';
  const sortField = sort.replace(/^-/, '');
  if (sortField !== 'title' && sortField !== 'dueDate') {
    return error(400, 'Tasks.InvalidSort', 'Sort by title or dueDate.');
  }
  const filter = parseFilter(params.get('filter'));
  if (!filter || params.has('filters')) {
    return error(400, 'Tasks.InvalidFilter', 'Filter by completed (eq) and dueDate (ge, le).');
  }
  const search = (params.get('searchTerm') ?? '').trim().toLowerCase();
  const direction = sort.startsWith('-') ? -1 : 1;
  const matching = [...tasks.values()]
    .filter((task) => task.title.toLowerCase().includes(search) && filter(task))
    .sort((a, b) =>
      sortField === 'title'
        ? direction * a.title.localeCompare(b.title)
        : compareDueDates(a.dueDate, b.dueDate, direction),
    );
  return Response.json({
    items: matching.slice((page - 1) * size, page * size),
    page,
    size,
    totalItems: matching.length,
    totalPages: Math.ceil(matching.length / size),
  });
}

export async function createTaskResponse(request: Request) {
  const input = await readInput(request);
  if (input instanceof Response) return input;
  if (duplicate(input)) return error(409, 'Tasks.DuplicateTitle', 'This title already exists.');
  const task: Task = { ...input, id: crypto.randomUUID(), dueDate: null };
  tasks.set(task.id, task);
  return Response.json(task, { status: 201 });
}

type TaskRouteContext = { params: Promise<{ id: string }> };

export async function updateTaskResponse(request: Request, context: TaskRouteContext) {
  const { id } = await context.params;
  if (!tasks.has(id)) return error(404, 'Tasks.NotFound', 'Task not found.');
  const input = await readInput(request);
  if (input instanceof Response) return input;
  // Recheck after awaiting the request body: another request may have deleted it.
  if (!tasks.has(id)) return error(404, 'Tasks.NotFound', 'Task not found.');
  if (duplicate(input, id)) return error(409, 'Tasks.DuplicateTitle', 'This title already exists.');
  const task: Task = { ...input, id, dueDate: tasks.get(id)?.dueDate ?? null };
  tasks.set(id, task);
  return Response.json(task);
}

export async function deleteTaskResponse(_request: Request, context: TaskRouteContext) {
  const { id } = await context.params;
  if (!tasks.delete(id)) return error(404, 'Tasks.NotFound', 'Task not found.');
  return new Response(null, { status: 204 });
}

/** Tasks without a due date sort last in either direction. */
function compareDueDates(a: string | null, b: string | null, direction: number): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return direction * a.localeCompare(b);
}

const COMPLETED_TERM = /^completed eq '(true|false)'$/;
const DUE_DATE_TERM = /^dueDate (ge|le) '(\d{4}-\d{2}-\d{2})'$/;

/**
 * The subset of the `filter` expression this example understands: clauses joined by `and`,
 * each `completed eq '…'` (several joined by `or` inside parentheses) or `dueDate ge|le '…'`.
 * `undefined` for anything else, so the route answers 400 like a real allow-list.
 */
function parseFilter(expression: string | null): ((task: Task) => boolean) | undefined {
  if (expression === null || expression === '') return () => true;
  const checks: ((task: Task) => boolean)[] = [];
  for (const clause of expression.split(' and ')) {
    const alternatives = clause.replace(/^\((.*)\)$/, '$1').split(' or ');
    const completed = alternatives.map((term) => COMPLETED_TERM.exec(term)?.[1]);
    if (completed.every((value) => value !== undefined)) {
      checks.push((task) => completed.includes(String(task.completed)));
      continue;
    }
    const due = alternatives.length === 1 ? DUE_DATE_TERM.exec(clause) : null;
    if (!due) return undefined;
    const [, operator, date] = due;
    checks.push(
      (task) =>
        task.dueDate !== null && (operator === 'ge' ? task.dueDate >= date : task.dueDate <= date),
    );
  }
  return (task) => checks.every((check) => check(task));
}
