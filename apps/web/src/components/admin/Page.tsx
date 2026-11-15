'use client';
import * as React from 'react';
import { ApiError, useApi, fmtDate, fmtDateTime, formatMoney } from '@lending/api-client';
import { Card, DataTable, Column, ErrorAlert, PageHeader, Pager, Spinner } from '@lending/ui';

/** Generic paged list: GET {path}?page=&limit=&...filters → array (or {rows,total}). */
export function ListPage<T extends Record<string, any>>({ title, subtitle, path, columns, filters, onRow, actions, empty, query = {} }: { title: string; subtitle?: string; path: string; columns: Column<T>[]; filters?: React.ReactNode; onRow?: (r: T) => void; actions?: React.ReactNode; empty?: string; query?: Record<string, string | undefined> }) {
  const [page, setPage] = React.useState(1);
  const qs = new URLSearchParams({ page: String(page), limit: '25', ...Object.fromEntries(Object.entries(query).filter(([, v]) => v)) as Record<string, string> }).toString();
  const { data, error, loading } = useApi<any>(`${path}${path.includes('?') ? '&' : '?'}${qs}`, [page]);
  const rows: T[] | undefined = Array.isArray(data) ? data : data?.rows;
  return (<><PageHeader title={title} subtitle={subtitle} actions={actions} />{filters && <div className="mb-3 flex flex-wrap gap-3">{filters}</div>}<ErrorAlert error={error} /><Card padded={false}>{loading && !rows ? <Spinner /> : <DataTable rows={rows} columns={columns} onRowClick={onRow} empty={empty} />}<Pager page={page} onPage={setPage} hasMore={(rows?.length ?? 0) >= 25} /></Card></>);
}
export { fmtDate, fmtDateTime, formatMoney };
export const maskCur = (m: any, c: string) => formatMoney(m, c);
export type { ApiError };
