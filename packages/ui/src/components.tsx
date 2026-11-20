'use client';
import * as React from 'react';
import clsx from 'clsx';
import { Loader2, AlertTriangle, CheckCircle2, Info, X, ChevronLeft, ChevronRight } from 'lucide-react';

export const cx = clsx;

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg'; loading?: boolean };
export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...p }: BtnProps) {
  const v = { primary: 'bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-sm shadow-brand-900/20 hover:from-brand-600 hover:to-brand-800 focus-visible:outline-brand-600', secondary: 'bg-white text-ink-800 shadow-sm ring-1 ring-inset ring-ink-200 hover:bg-ink-50 hover:ring-ink-300', ghost: 'text-ink-700 hover:bg-ink-100', danger: 'bg-gradient-to-b from-bad-600 to-bad-700 text-white shadow-sm hover:from-bad-700 hover:to-bad-700' }[variant];
  const s = { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2.5 text-sm', lg: 'px-6 py-3.5 text-base' }[size];
  return (
    <button {...p} disabled={disabled || loading} className={clsx('inline-flex items-center justify-center gap-2 rounded-xl font-medium transition duration-150 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50', v, s, className)}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{children}
    </button>
  );
}

export function Card({ title, actions, children, className, padded = true }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={clsx('rounded-2xl bg-white shadow-card ring-1 ring-ink-100/80', className)}>
      {(title || actions) && <header className="flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-3.5"><h2 className="font-sans text-sm font-semibold tracking-tight text-ink-900">{title}</h2><div className="flex gap-2">{actions}</div></header>}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

const TONES: Record<string, string> = { ok: 'bg-ok-50 text-ok-700 ring-ok-600/20', warn: 'bg-warn-50 text-warn-700 ring-warn-600/20', bad: 'bg-bad-50 text-bad-700 ring-bad-600/20', info: 'bg-brand-50 text-brand-700 ring-brand-600/20', neutral: 'bg-ink-100 text-ink-700 ring-ink-300/40' };
export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', TONES[tone])}><span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden />{children}</span>;
}
const STATUS_TONE: Record<string, keyof typeof TONES> = {
  VERIFIED: 'ok', APPROVED: 'ok', ACTIVE: 'ok', CURRENT: 'ok', PAID: 'ok', SETTLED: 'ok', SUCCEEDED: 'ok', CLEAN: 'ok', CLOSED: 'neutral', RESOLVED: 'ok', CLEARED: 'ok', OFFER_ISSUED: 'info', OFFER_ACCEPTED: 'info', DISBURSED: 'ok', READY_FOR_DISBURSEMENT: 'info',
  DRAFT: 'neutral', SUBMITTED: 'info', UNDER_REVIEW: 'info', PENDING: 'warn', PENDING_APPROVAL: 'warn', PENDING_AUTHORIZATION: 'warn', AWAITING_DOCUMENTS: 'warn', AWAITING_VERIFICATION: 'warn', REQUIRES_MANUAL_REVIEW: 'warn', REFERRED: 'warn', CONDITIONS_PENDING: 'warn', DUE_SOON: 'warn', PAST_DUE: 'warn', ALERT: 'warn', OPEN: 'warn', ESCALATED: 'bad',
  DECLINED: 'bad', REJECTED: 'bad', FAILED: 'bad', DELINQUENT: 'bad', DEFAULT: 'bad', CHARGED_OFF: 'bad', DISABLED: 'bad', WITHDRAWN: 'neutral', EXPIRED: 'neutral', HIGH: 'bad', MEDIUM: 'warn', LOW: 'ok', CONFIRMED: 'bad', REVERSED: 'bad', RESTRICTED: 'warn', FORBEARANCE: 'info', RESTRUCTURED: 'info', LEGAL_REVIEW: 'bad',
};
export const StatusBadge = ({ status }: { status?: string | null }) => (status ? <Badge tone={STATUS_TONE[status] ?? 'neutral'}>{status.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</Badge> : <span>—</span>);

export function Alert({ tone = 'info', title, children, onClose }: { tone?: 'info' | 'ok' | 'warn' | 'bad'; title?: string; children?: React.ReactNode; onClose?: () => void }) {
  const Icon = { info: Info, ok: CheckCircle2, warn: AlertTriangle, bad: AlertTriangle }[tone];
  const c = { info: 'bg-brand-50 text-brand-900 ring-brand-200', ok: 'bg-ok-50 text-ok-700 ring-ok-600/20', warn: 'bg-warn-50 text-warn-700 ring-warn-600/20', bad: 'bg-bad-50 text-bad-700 ring-bad-600/20' }[tone];
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={clsx('flex gap-3 rounded-xl p-3.5 text-sm ring-1 ring-inset', c)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{title && <p className="font-semibold">{title}</p>}{children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}</div>
      {onClose && <button onClick={onClose} aria-label="Dismiss"><X className="h-4 w-4" /></button>}
    </div>
  );
}
export const ErrorAlert = ({ error }: { error?: { message: string; fields?: { path: string; message: string }[]; extra?: any } | null }) =>
  error ? (
    <Alert tone="bad" title={error.message}>
      {error.fields?.length ? <ul className="list-disc pl-4">{error.fields.map((f, i) => <li key={i}>{f.path ? `${f.path}: ` : ''}{f.message}</li>)}</ul> : null}
      {error.extra?.blockers?.length ? <ul className="list-disc pl-4">{error.extra.blockers.map((b: string, i: number) => <li key={i}>{b}</li>)}</ul> : null}
      {error.extra?.missing?.length ? <ul className="list-disc pl-4">{error.extra.missing.map((b: string, i: number) => <li key={i}>{b}</li>)}</ul> : null}
      {error.extra?.reasons?.length ? <ul className="list-disc pl-4">{error.extra.reasons.map((b: string, i: number) => <li key={i}>{b}</li>)}</ul> : null}
    </Alert>
  ) : null;

export const Spinner = ({ label = 'Loading' }: { label?: string }) => <div className="flex items-center gap-2 p-6 text-sm text-ink-500" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />{label}…</div>;
export const Empty = ({ title, hint }: { title: string; hint?: string }) => <div className="p-8 text-center"><p className="font-medium text-ink-700">{title}</p>{hint && <p className="mt-1 text-sm text-ink-500">{hint}</p>}</div>;

export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  React.useEffect(() => { if (!open) return; const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [open, onClose]);
  if (!open) return null;
  const w = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={clsx('max-h-[90vh] w-full overflow-auto rounded-2xl bg-white shadow-premium animate-fade-up', w)}>
        <header className="flex items-center justify-between border-b border-ink-100 px-5 py-4"><h2 className="font-display text-lg font-semibold text-ink-900">{title}</h2><button onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button></header>
        <div className="p-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-ink-100 px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string; badge?: number }[]; value: string; onChange: (k: string) => void }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-ink-200">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)} className={clsx('whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors', value === t.key ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-500 hover:text-ink-800')}>
          {t.label}{t.badge ? <span className="ml-2 rounded-full bg-ink-100 px-1.5 text-xs">{t.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

export interface Column<T> { key: string; header: string; render?: (row: T) => React.ReactNode; className?: string; align?: 'right' }
export function DataTable<T extends Record<string, any>>({ columns, rows, onRowClick, empty = 'Nothing to show', dense }: { columns: Column<T>[]; rows: T[] | undefined; onRowClick?: (r: T) => void; empty?: string; dense?: boolean }) {
  if (!rows) return <Spinner />;
  if (!rows.length) return <Empty title={empty} />;
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-ink-100 text-sm">
        <thead className="bg-ink-50/80"><tr>{columns.map((c) => <th key={c.key} scope="col" className={clsx('px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-ink-500', c.align === 'right' && 'text-right', c.className)}>{c.header}</th>)}</tr></thead>
        <tbody className="divide-y divide-ink-100 bg-white">
          {rows.map((r, i) => (
            <tr key={r.id ?? i} onClick={() => onRowClick?.(r)} onKeyDown={(e) => e.key === 'Enter' && onRowClick?.(r)} tabIndex={onRowClick ? 0 : undefined} className={clsx('transition-colors hover:bg-ink-50/70', onRowClick && 'cursor-pointer focus:bg-ink-50 focus:outline-none')}>
              {columns.map((c) => <td key={c.key} className={clsx('px-4', dense ? 'py-1.5' : 'py-2.5', c.align === 'right' && 'text-right tabular-nums', c.className)}>{c.render ? c.render(r) : String(r[c.key] ?? '—')}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Stat = ({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: 'ok' | 'warn' | 'bad' }) => (
  <div className="relative overflow-hidden rounded-2xl bg-white p-5 shadow-card ring-1 ring-ink-100/80"><span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-400 to-brand-700" aria-hidden /><p className="text-xs font-medium uppercase tracking-wider text-ink-500">{label}</p><p className={clsx('mt-1.5 font-display text-3xl font-semibold tabular-nums tracking-tight', tone === 'bad' ? 'text-bad-600' : tone === 'warn' ? 'text-warn-600' : tone === 'ok' ? 'text-ok-600' : 'text-ink-900')}>{value}</p>{hint && <p className="mt-0.5 text-xs text-ink-500">{hint}</p>}</div>
);
export const KV = ({ items }: { items: [string, React.ReactNode][] }) => (
  <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">{items.map(([k, v]) => <div key={k}><dt className="text-xs font-medium uppercase tracking-wide text-ink-500">{k}</dt><dd className="mt-0.5 text-sm text-ink-900">{v ?? '—'}</dd></div>)}</dl>
);
export const Pager = ({ page, onPage, hasMore }: { page: number; onPage: (p: number) => void; hasMore: boolean }) => (
  <div className="flex items-center justify-end gap-2 p-3 text-sm"><Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft className="h-4 w-4" />Prev</Button><span className="text-ink-500">Page {page}</span><Button variant="secondary" size="sm" disabled={!hasMore} onClick={() => onPage(page + 1)}>Next<ChevronRight className="h-4 w-4" /></Button></div>
);
export function Stepper({ steps, current, done }: { steps: { key: string; title: string }[]; current: number; done: string[] }) {
  return (
    <ol className="flex flex-wrap gap-2 text-xs" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s.key} aria-current={i + 1 === current ? 'step' : undefined} className={clsx('flex items-center gap-1.5 rounded-full px-3 py-1 ring-1 ring-inset', i + 1 === current ? 'bg-brand-600 text-white shadow-sm ring-brand-600' : done.includes(s.key) ? 'bg-ok-50 text-ok-700 ring-ok-600/20' : 'bg-white text-ink-500 ring-ink-200')}>
          <span className="font-semibold">{i + 1}</span><span className="hidden sm:inline">{s.title}</span>{done.includes(s.key) && i + 1 !== current ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : null}
        </li>
      ))}
    </ol>
  );
}
export const PageHeader = ({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-display text-2xl font-semibold text-ink-900 sm:text-3xl">{title}</h1>{subtitle && <p className="mt-1.5 max-w-2xl text-sm text-ink-500">{subtitle}</p>}</div><div className="flex gap-2">{actions}</div></div>
);
export function JsonView({ value, maxHeight = 320 }: { value: unknown; maxHeight?: number }) {
  return <pre className="overflow-auto rounded-lg bg-ink-900 p-3 text-xs text-ink-100" style={{ maxHeight }}>{JSON.stringify(value, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2)}</pre>;
}
