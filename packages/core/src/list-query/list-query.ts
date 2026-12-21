export type FilterOperator = 'eq' | 'ne' | 'gt' | 'ge' | 'lt' | 'le' | 'cn' | 'sw' | 'ew';

export type SortTerm<TField extends string = string> = {
  field: TField;
  descending?: boolean;
};

export type FilterTerm<TField extends string = string> = {
  field: TField;
  operator: FilterOperator;
  value: string;
};

export type FilterGroup<TField extends string = string> =
  | { and: FilterNode<TField>[] }
  | { or: FilterNode<TField>[] };

export type FilterNode<TField extends string = string> = FilterTerm<TField> | FilterGroup<TField>;

export type FilterSerializer = (node: FilterNode) => string;

export type ListQueryParams<
  TSortField extends string = string,
  TFilterField extends string = string,
> = {
  searchTerm?: string;
  sort?: SortTerm<TSortField>[];
  filters?: FilterTerm<TFilterField>[];
  /** A condition tree, combined with `filters` by `and`. Any field name: it is not a user filter. */
  filter?: FilterNode;
  page?: number;
  size?: number;
};

export const MAX_LIST_SIZE = 100;

export type OffsetPagedResult<T> = {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

export const FIRST_PAGE = 1;

export function nextPageParam({
  page,
  totalPages,
}: OffsetPagedResult<unknown>): number | undefined {
  return page < totalPages ? page + 1 : undefined;
}

export function toListSearchParams(
  params: ListQueryParams,
  options?: { serializeFilter?: FilterSerializer },
): URLSearchParams {
  const searchParams = new URLSearchParams();
  const searchTerm = params.searchTerm?.trim();
  const sort = params.sort?.map(sortExpression).join(',');
  const filter = (options?.serializeFilter ?? toODataFilter)({
    and: [filterTermsToNode(params.filters ?? []), ...(params.filter ? [params.filter] : [])],
  });

  if (searchTerm) searchParams.set('searchTerm', searchTerm);
  if (sort) searchParams.set('sort', sort);
  if (filter) searchParams.set('filter', filter);
  if (params.page !== undefined) searchParams.set('page', String(params.page));
  if (params.size !== undefined) searchParams.set('size', String(params.size));

  return searchParams;
}

function sortExpression({ field, descending }: SortTerm): string {
  return descending ? `-${field}` : field;
}

export function toFilterExpression(filters: FilterTerm[]): string {
  return toODataFilter(filterTermsToNode(filters));
}

export function filterTermsToNode(filters: readonly FilterTerm[]): FilterNode {
  const clauses: FilterNode[] = [];
  const equalities = new Map<string, FilterTerm[]>();

  for (const filter of filters) {
    if (!filter.value) continue;
    if (filter.operator !== 'eq') {
      clauses.push(filter);
      continue;
    }
    const alternatives = equalities.get(filter.field);
    if (!alternatives) {
      const created = [filter];
      equalities.set(filter.field, created);
      clauses.push({ or: created });
    } else if (!alternatives.some(({ value }) => value === filter.value)) {
      alternatives.push(filter);
    }
  }

  return { and: clauses };
}

const FIELD_NAME = /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/;

export function toODataFilter(node: FilterNode): string {
  const normalized = normalizeFilter(node, true);
  return normalized ? writeFilter(normalized) : '';
}

function isTerm(node: FilterNode): node is FilterTerm {
  return 'field' in node;
}

function groupKind(group: FilterGroup): 'and' | 'or' {
  return 'and' in group ? 'and' : 'or';
}

function groupChildren(group: FilterGroup): FilterNode[] {
  return 'and' in group ? group.and : group.or;
}

function normalizeFilter(node: FilterNode, root = false): FilterNode | undefined {
  if (isTerm(node)) {
    if (!node.value) return undefined;
    if (!FIELD_NAME.test(node.field)) throw new Error(`Invalid filter field name: "${node.field}"`);
    return node;
  }
  const kind = groupKind(node);
  const children: FilterNode[] = [];
  for (const child of groupChildren(node)) {
    const normalized = normalizeFilter(child);
    if (!normalized) continue;
    if (!isTerm(normalized) && groupKind(normalized) === kind) {
      children.push(...groupChildren(normalized));
    } else {
      children.push(normalized);
    }
  }
  if (children.length === 0) return undefined;
  // Only at the root does a lone group of the other kind stay wrapped, so the legacy
  // "(role eq 'r1' or role eq 'r2')" keeps its parentheses.
  if (children.length === 1 && (!root || isTerm(children[0]))) return children[0];
  return kind === 'and' ? { and: children } : { or: children };
}

function writeFilter(node: FilterNode): string {
  if (isTerm(node)) return comparisonExpression(node);
  const kind = groupKind(node);
  return groupChildren(node)
    .map((child) => {
      const text = writeFilter(child);
      return !isTerm(child) && groupKind(child) !== kind ? `(${text})` : text;
    })
    .join(` ${kind} `);
}

const FILTER_FUNCTIONS = { cn: 'contains', sw: 'startswith', ew: 'endswith' } as const;

function comparisonExpression({ field, operator, value }: FilterTerm): string {
  const literal = `'${value.replaceAll("'", "''")}'`;
  return operator === 'cn' || operator === 'sw' || operator === 'ew'
    ? `${FILTER_FUNCTIONS[operator]}(${field},${literal})`
    : `${field} ${operator} ${literal}`;
}
