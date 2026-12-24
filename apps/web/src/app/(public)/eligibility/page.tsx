'use client';
import * as React from 'react';
import { useApi } from '@lending/api-client';
import { Alert, Card, Checkbox, Spinner } from '@lending/ui';
import { useCountry } from '@/lib/country';
import { NeedCountry } from '@/components/ProductList';
import { PageHero } from '@/components/site/PageHero';

export default function Eligibility() {
  const { country, current } = useCountry();
  const { data } = useApi<any>(country ? `/public/countries/${country}` : null);
  const [ok, setOk] = React.useState({ age: false, resident: false, income: false, id: false });
  return (
    <>
      <PageHero title="Check basic eligibility">A quick self-check of the general requirements. It is not a credit decision and does not affect your credit file.</PageHero>
      <div className="wrap-narrow section space-y-5">
        {!country ? <NeedCountry /> : !data ? <Spinner /> : (<>
          {!data.available && <Alert tone="warn" title={`${data.name} is not open yet`}>We are not currently accepting applications here.</Alert>}
          <Card title={`Requirements in ${data.name}`}>
            <div className="space-y-4">
              <Checkbox label="I am at least the minimum age to borrow in my country (usually 18; may differ by region)" checked={ok.age} onChange={(v) => setOk({ ...ok, age: v })} />
              <Checkbox label={`I live in ${data.name}${data.regions?.length ? ` (${data.regionLabel.toLowerCase()} availability varies)` : ''}`} checked={ok.resident} onChange={(v) => setOk({ ...ok, resident: v })} />
              <Checkbox label="I have a regular source of income I can evidence" checked={ok.income} onChange={(v) => setOk({ ...ok, income: v })} />
              <Checkbox label={`I have one of these ID documents: ${data.idDocuments.map((d: string) => d.replace(/_/g, ' ').toLowerCase()).join(', ')}`} checked={ok.id} onChange={(v) => setOk({ ...ok, id: v })} />
            </div>
          </Card>
          {Object.values(ok).every(Boolean) ? <Alert tone="ok" title="You meet the general requirements">Specific loans have additional criteria and we assess affordability for every application. Start an application to find out your options.</Alert> : <Alert tone="info">Tick each statement that is true for you.</Alert>}
          {!!data.identifiers.length && <Alert tone="info" title="Identification numbers">If we need a national identification number we only ask at the identity step, explain why, and store it encrypted in a separate vault. We never ask for it at registration.</Alert>}
        </>)}
      </div>
    </>
  );
}
