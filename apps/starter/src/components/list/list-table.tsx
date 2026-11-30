'use client';

import type {
  ListTable as ListTableInstance,
  ListTableFeatures,
  ListTableRow,
} from '@athene-x/whimui/list-query';
import type { ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import { DataTable, DataTablePagination } from '@/components/athene-x/data-table';

export type ListTableProps<TData extends ListTableRow> = {
  table: ListTableInstance<TData>;
  label: string;
  isLoading?: boolean;
  toolbar?: ReactNode;
  empty?: ReactNode;
  pagination?: 'simple' | 'numbered' | null;
  onRowClick?: (row: TData) => void;
  rowContextMenu?: (row: TData) => ReactNode;
  rowClassName?: (row: TData) => string | undefined;
  className?: string;
};

export function ListTable<TData extends ListTableRow>({
  table,
  label,
  isLoading,
  toolbar,
  empty,
  pagination = 'simple',
  onRowClick,
  rowContextMenu,
  rowClassName,
  className,
}: ListTableProps<TData>) {
  const t = useTranslations('ui');

  return (
    <DataTable<ListTableFeatures, TData>
      table={table}
      label={label}
      className={className}
      isLoading={isLoading}
      loadingLabel={t('status.loading')}
      toolbar={toolbar}
      empty={empty}
      emptyLabel={t('noResults')}
      onRowClick={onRowClick && ((row) => onRowClick(row.original))}
      rowContextMenu={rowContextMenu && ((row) => rowContextMenu(row.original))}
      rowClassName={rowClassName && ((row) => rowClassName(row.original))}
      pagination={
        pagination && (
          <DataTablePagination<ListTableFeatures, TData>
            table={table}
            variant={pagination}
            pageSizeLabel={t('pagination.rowsPerPage')}
            previousLabel={t('pagination.previous')}
            nextLabel={t('pagination.next')}
            formatTotal={({ total }) => t('pagination.total', { count: total })}
            formatPage={(page, pageCount) => t('pagination.pageOf', { page, pageCount })}
            formatPageLabel={(page) => t('pagination.goToPage', { page })}
          />
        )
      }
    />
  );
}
