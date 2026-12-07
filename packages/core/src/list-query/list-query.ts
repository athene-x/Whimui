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

export type ListQueryParams<
  TSortField extends string = string,
  TFilterField extends string = string,
> = {
  searchTerm?: string;
  sort?: SortTerm<TSortField>[];
  filters?: FilterTerm<TFilterField>[];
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

export function toListSearchParams(params: ListQueryParams): URLSearchParams {
  const searchParams = new URLSearchParams();
  const searchTerm = params.searchTerm?.trim();
  const sort = params.sort?.map(sortExpression).join(',');
  const filter = toFilterExpression(params.filters ?? []);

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
  const clauses: string[][] = [];
  const equalities = new Map<string, string[]>();

  for (const filter of filters) {
    if (!filter.value) continue;
    const comparison = comparisonExpression(filter);
    if (filter.operator !== 'eq') {
      clauses.push([comparison]);
      continue;
    }
    const alternatives = equalities.get(filter.field);
    if (!alternatives) {
      const created = [comparison];
      equalities.set(filter.field, created);
      clauses.push(created);
    } else if (!alternatives.includes(comparison)) {
      alternatives.push(comparison);
    }
  }

  return clauses
    .map((alternatives) =>
      alternatives.length > 1 ? `(${alternatives.join(' or ')})` : alternatives[0],
    )
    .join(' and ');
}

const FILTER_FUNCTIONS = { cn: 'contains', sw: 'startswith', ew: 'endswith' } as const;

function comparisonExpression({ field, operator, value }: FilterTerm): string {
  const literal = `'${value.replaceAll("'", "''")}'`;
  return operator === 'cn' || operator === 'sw' || operator === 'ew'
    ? `${FILTER_FUNCTIONS[operator]}(${field},${literal})`
    : `${field} ${operator} ${literal}`;
}
