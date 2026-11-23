'use client';
import * as React from 'react';
import Link from 'next/link';
import { api, ApiError, fmtDateTime } from '@lending/api-client';
import { Badge, Button, Empty, ErrorAlert, Spinner } from '@lending/ui';
import { Check, CheckCheck, MailOpen, Trash2 } from 'lucide-react';

/** Inbox with full control: mark read / unread, delete one, select several, delete selected, clear read, clear all. Used on the Overview card and the Notifications page. */
export function NotificationList({ items, reload, limit, compact }: { items: any[] | undefined; reload: () => void; limit?: number; compact?: boolean }) {
  const [sel, setSel] = React.useState<string[]>([]); const [busy, setBusy] = React.useState(false); const [err, setErr] = React.useState<ApiError | null>(null); const [confirm, setConfirm] = React.useState<'' | 'selected' | 'read' | 'all'>('');
  const rows = (items ?? []).slice(0, limit ?? 1000);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(null); try { await fn(); setSel([]); setConfirm(''); reload(); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); } };
  if (!items) return <Spinner />;
  const unread = items.filter((n) => !n.readAt).length;
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-ink-100 px-4 py-2.5 text-xs">
        {items.length > 0 && !compact && <label className="mr-1 flex items-center gap-1.5 text-ink-600"><input type="checkbox" className="h-3.5 w-3.5 rounded border-ink-300" checked={sel.length > 0 && sel.length === rows.length} onChange={(e) => setSel(e.target.checked ? rows.map((r) => r.id) : [])} />Select all</label>}
        <span className="text-ink-500">{unread} unread · {items.length} total</span>
        <span className="ml-auto flex flex-wrap gap-1.5">
          {unread > 0 && <Button size="sm" variant="secondary" loading={busy} onClick={() => run(() => api('/me/notifications/read-all', { body: {} }))}><CheckCheck className="h-3.5 w-3.5" />Mark all read</Button>}
          {sel.length > 0 && <Button size="sm" variant="danger" onClick={() => setConfirm('selected')}><Trash2 className="h-3.5 w-3.5" />Delete selected ({sel.length})</Button>}
          {items.some((n) => n.readAt) && <Button size="sm" variant="secondary" onClick={() => setConfirm('read')}>Clear read</Button>}
          {items.length > 0 && <Button size="sm" variant="ghost" onClick={() => setConfirm('all')}>Clear all</Button>}
        </span>
      </div>
      {confirm && <div className="flex flex-wrap items-center gap-3 bg-warn-50 px-4 py-2.5 text-sm text-warn-700">
        <span>{confirm === 'selected' ? `Delete ${sel.length} selected notification(s)?` : confirm === 'read' ? 'Delete all notifications you have already read?' : 'Delete every notification in your inbox?'} This cannot be undone.</span>
        <Button size="sm" variant="danger" loading={busy} onClick={() => run(() => (confirm === 'selected' ? api('/me/notifications/delete', { body: { ids: sel } }) : api('/me/notifications/clear', { body: { scope: confirm } })))}>Yes, delete</Button><Button size="sm" variant="ghost" onClick={() => setConfirm('')}>Cancel</Button></div>}
      {err && <div className="px-4 pt-2"><ErrorAlert error={err} /></div>}
      {!rows.length ? <Empty title="Nothing new" hint="Notifications about your applications and loans appear here." /> : (
        <ul className="divide-y divide-ink-100">{rows.map((n) => (
          <li key={n.id} className={`flex items-start gap-3 px-4 py-3 text-sm ${n.readAt ? '' : 'bg-brand-50/40'}`}>
            {!compact && <input type="checkbox" aria-label="Select notification" className="mt-1 h-3.5 w-3.5 rounded border-ink-300" checked={sel.includes(n.id)} onChange={() => toggle(n.id)} />}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-medium text-ink-900">{!n.readAt && <Badge tone="info">New</Badge>}<span className="truncate">{n.title}</span></p>
              <p className="mt-0.5 text-ink-600">{n.body}</p>
              <p className="mt-1 text-xs text-ink-400">{fmtDateTime(n.createdAt)}{n.data?.link && <> · <Link className="text-brand-700 underline" href={n.data.link}>Open</Link></>}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              {n.readAt ? <button type="button" title="Mark as unread" aria-label="Mark as unread" disabled={busy} onClick={() => run(() => api(`/me/notifications/${n.id}/unread`, { body: {} }))} className="rounded p-1.5 text-ink-500 hover:bg-ink-100"><MailOpen className="h-4 w-4" /></button>
                : <button type="button" title="Mark as read" aria-label="Mark as read" disabled={busy} onClick={() => run(() => api(`/me/notifications/${n.id}/read`, { body: {} }))} className="rounded p-1.5 text-ink-500 hover:bg-ink-100"><Check className="h-4 w-4" /></button>}
              <button type="button" title="Delete" aria-label="Delete notification" disabled={busy} onClick={() => run(() => api(`/me/notifications/${n.id}`, { method: 'DELETE' }))} className="rounded p-1.5 text-bad-600 hover:bg-bad-50"><Trash2 className="h-4 w-4" /></button>
            </div>
          </li>))}</ul>)}
    </div>
  );
}