'use client';
import * as React from 'react';
import { api, useApi } from '@lending/api-client';
import { DOCUMENT_TEMPLATE_TYPES } from '@lending/shared';
import { Alert, Button, Card, DataTable, Input, PageHeader, StatusBadge } from '@lending/ui';
import { JsonModal, useAction } from '@/components/admin/Tools';
import { useCan } from '@/lib/admin/auth';
export default function Templates() {
  const t = useApi<any[]>('/admin/templates'); const [open, setOpen] = React.useState(false); const [prev, setPrev] = React.useState<any>(null); const [ref, setRef] = React.useState(''); const act = useAction(() => t.reload());
  const canW = useCan('template:write'); const canA = useCan('template:approve');
  return (<><PageHeader title="Document templates" subtitle="Agreements, disclosures and notices are versioned legal text. Only APPROVED templates (reviewed by someone other than the author) are ever shown to customers." actions={canW && <Button onClick={() => setOpen(true)}>New draft</Button>} />
    {act.banner}<Alert tone="warn">Template content is Markdown with Handlebars placeholders. The seeded demo templates are marked “NOT LEGAL TEXT” and must be replaced by counsel-approved wording per country and language.</Alert>
    <Card padded={false} className="mt-4"><DataTable rows={t.data} columns={[{ key: 'key', header: 'Key' }, { key: 'type', header: 'Type' }, { key: 'country', header: 'Country', render: (r: any) => r.country ?? 'all' }, { key: 'language', header: 'Lang' }, { key: 'version', header: 'v' }, { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> }, { key: 'legalReviewRef', header: 'Legal ref' }, { key: 'a', header: '', render: (r: any) => r.status !== 'APPROVED' && canA ? <div className="flex gap-1"><Input className="w-40" placeholder="Legal review ref" value={ref} onChange={(e) => setRef(e.target.value)} /><Button size="sm" onClick={() => act.run(`/admin/templates/${r.id}/approve`, { legalReviewRef: ref })}>Approve</Button></div> : null }]} /></Card>
    <JsonModal open={open} onClose={() => setOpen(false)} title="New template draft" hint={`Types: ${DOCUMENT_TEMPLATE_TYPES.join(', ')}`} initial={{ key: 'LOAN_AGREEMENT', type: 'LOAN_AGREEMENT', country: 'GB', language: 'en', productCategory: null, content: '# Title\n\nDear {{borrowerName}}…', requiredVariables: ['borrowerName'] }} onSubmit={async (v) => { await api('/admin/templates', { body: v }); t.reload(); }} />
    <JsonModal open={!!prev} onClose={() => setPrev(null)} title="Preview" initial={prev} onSubmit={async () => false} /></>);
}
