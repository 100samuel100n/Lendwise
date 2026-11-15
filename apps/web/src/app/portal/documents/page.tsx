'use client';
import { api, fmtDate, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, PageHeader, StatusBadge } from '@lending/ui';
import { UploadBox } from '@/components/portal/Upload';
export default function Documents() {
  const docs = useApi<any[]>('/me/documents'); const gen = useApi<any[]>('/me/agreements');
  const download = async (id: string) => { const r = await api(`/me/documents/${id}/download-url`, { body: {} }); window.location.href = r.url; };
  return (<><PageHeader title="Documents" subtitle="Your uploads and the agreements we have issued to you." />
    <Alert tone="info" title="Identity documents are write-only">For your protection, identity documents cannot be downloaded again after upload. You can replace them any time.</Alert>
    <div className="mt-4 space-y-4"><Card title="Agreements & statements" padded={false}><DataTable rows={gen.data} empty="Nothing yet" columns={[{ key: 'type', header: 'Document', render: (d: any) => d.type.replace(/_/g, ' ').toLowerCase() }, { key: 'reference', header: 'Reference' }, { key: 'presentedAt', header: 'Date', render: (d: any) => fmtDate(d.presentedAt) }, { key: 'status', header: 'Status', render: (d: any) => <StatusBadge status={d.status} /> }, { key: 'dl', header: '', render: (d: any) => d.storedDocumentId ? <Button size="sm" variant="secondary" onClick={() => download(d.storedDocumentId)}>Download PDF</Button> : null }]} /></Card>
      <Card title="Your uploads" padded={false}><DataTable rows={docs.data} empty="No uploads" columns={[{ key: 'kind', header: 'Type', render: (d: any) => d.kind.replace(/_/g, ' ').toLowerCase() }, { key: 'createdAt', header: 'Uploaded', render: (d: any) => fmtDate(d.createdAt) }, { key: 'status', header: 'Status', render: (d: any) => <StatusBadge status={d.status} /> }, { key: 'dl', header: '', render: (d: any) => d.classification === 'HIGHEST' ? <span className="text-xs text-ink-500">Write-only</span> : <Button size="sm" variant="secondary" onClick={() => download(d.id)}>Download</Button> }]} /></Card>
      <Card title="Upload a document"><UploadBox kind="OTHER" label="Additional document" onDone={() => docs.reload()} /></Card></div></>);
}
