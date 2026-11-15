'use client';
import { useApi } from '@lending/api-client';
import { Card, Spinner } from '@lending/ui';
import { Markdown } from '@/components/portal/Markdown';
export default function Agreement({ params }: { params: { id: string } }) {
  const d = useApi<any>(`/me/agreements/${params.id}`);
  return !d.data ? <Spinner /> : <Card title={`${d.data.type.replace(/_/g, ' ')} · ${d.data.reference}`}><Markdown text={d.data.markdown} /></Card>;
}
