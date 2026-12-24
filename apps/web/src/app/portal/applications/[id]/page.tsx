'use client';
import Link from 'next/link';
import { Wizard } from '@/components/portal/wizard/Wizard';
export default function ApplicationPage({ params }: { params: { id: string } }) {
  return (<><p className="mb-3 text-sm"><Link className="text-brand-700 underline" href={`/portal/applications/${params.id}/guarantors`}>Add or manage guarantors</Link> <span className="text-ink-500">(only if your loan needs one)</span></p><Wizard id={params.id} /></>);
}
