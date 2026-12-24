import { api } from '@lending/api-client';

export type DocScope = 'me' | 'admin';

/**
 * View a document: opens it IN THE BROWSER (new tab) — it is not downloaded. The tab is opened synchronously on the click so popup
 * blockers allow it, then pointed at the short-lived signed URL. No reason is asked for; access is still logged server-side.
 */
export async function viewDocument(scope: DocScope, id: string): Promise<void> {
  const tab = window.open('about:blank', '_blank');
  try {
    const r = await api<{ url: string }>(`/${scope}/documents/${id}/download-url`, { body: { disposition: 'inline' } });
    if (tab) tab.location.href = r.url; else window.location.assign(r.url);
  } catch (e) { tab?.close(); throw e; }
}

/** Download a document to disk (Content-Disposition: attachment). */
export async function downloadDocument(scope: DocScope, id: string): Promise<void> {
  const r = await api<{ url: string }>(`/${scope}/documents/${id}/download-url`, { body: { disposition: 'attachment' } });
  const a = document.createElement('a'); a.href = r.url; a.download = ''; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
}

/** Permanently delete a document (all stored copies, including every Backblaze B2 version). */
export async function deleteDocument(scope: DocScope, id: string, reason?: string): Promise<void> {
  await api(`/${scope}/documents/${id}`, { method: 'DELETE', body: reason ? { reason } : undefined });
}