'use client';
import { useApi } from '@lending/api-client';
import { Alert, Card, Spinner } from '@lending/ui';
import { useCountry } from '@/lib/country';
export default function Regulatory() {
  const { country } = useCountry();
  const { data } = useApi<any>(`/public/company?country=${country ?? 'GB'}`);
  if (!data) return <Spinner />;
  return (
    <div className="mx-auto max-w-3xl px-4 py-12"><h1 className="text-3xl font-semibold">Regulatory information</h1>
      <div className="mt-6 space-y-4">
        <Card title="Lender"><p className="text-sm">{data.lenderName}</p><p className="text-sm text-ink-600">{data.lenderRegistration}</p></Card>
        <Card title="Authorisations">{data.authorizations.length ? <ul className="space-y-2 text-sm">{data.authorizations.map((a: any, i: number) => <li key={i}><strong>{a.type}</strong> — {a.authority}, reference {a.reference}</li>)}</ul> : <Alert tone="info">No authorisation is displayed for this country. We list an authorisation here only after compliance has verified it, and we never show a regulator’s name or seal we do not hold.</Alert>}</Card>
      </div></div>
  );
}
