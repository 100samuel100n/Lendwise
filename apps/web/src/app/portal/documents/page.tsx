'use client';
import { api, fmtDate, useApi } from '@lending/api-client';
import { Alert, Button, Card, DataTable, PageHeader, StatusBadge } from '@lending/ui';
import { UploadBox } from '@/components/portal/Upload';
import { DocActions } from '@/components/DocActions';
import { downloadDocument, viewDocument } from '@/lib/docs';

const kb = (n?: number) => (n === undefined ? '' : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function Documents() {
  // /me/documents only returns files the customer uploaded themselves. Identity photos, facial-check screenshots and recordings never appear here.
  const docs = useApi<any[]>('/me/documents'); const gen = useApi<any[]>('/me/agreements');
  const mine = docs.data ?? [];
  return (<><PageHeader title="Documents" subtitle="Files you have uploaded and the agreements we have issued to you." />
    <div className="mt-4 space-y-4">
      <Card title="Agreements & statements" padded={false}><DataTable rows={gen.data} empty="Nothing yet" columns={[{ key: 'type', header: 'Document', render: (d: any) => d.type.replace(/_/g, ' ').toLowerCase() }, { key: 'reference', header: 'Reference' }, { key: 'presentedAt', header: 'Date', render: (d: any) => fmtDate(d.presentedAt) }, { key: 'status', header: 'Status', render: (d: any) => <StatusBadge status={d.status} /> },
        { key: 'dl', header: '', render: (d: any) => d.storedDocumentId ? <div className="flex justify-end gap-1.5"><Button size="sm" variant="secondary" onClick={() => viewDocument('me', d.storedDocumentId)}>View</Button><Button size="sm" variant="secondary" onClick={() => downloadDocument('me', d.storedDocumentId)}>Download</Button></div> : null }]} /></Card>
      {mine.length > 0 && <Card title="Your uploads" padded={false}><DataTable rows={mine} columns={[{ key: 'kind', header: 'Type', render: (d: any) => d.kind.replace(/_/g, ' ').toLowerCase() }, { key: 'size', header: 'Size', render: (d: any) => kb(d.file?.sizeBytes) }, { key: 'createdAt', header: 'Uploaded', render: (d: any) => fmtDate(d.createdAt) }, { key: 'status', header: 'Status', render: (d: any) => <StatusBadge status={d.status} /> },
        { key: 'a', header: '', render: (d: any) => <DocActions scope="me" doc={d} canDelete={d.canDelete} onDeleted={() => docs.reload()} /> }]} /></Card>}
      <Card title="Upload a document"><UploadBox kind="OTHER" label="Additional document" onDone={() => docs.reload()} /></Card>
      {mine.length === 0 && docs.data && <Alert tone="info">Files you upload yourself will be listed here, where you can view, download or delete them.</Alert>}
    </div></>);
}