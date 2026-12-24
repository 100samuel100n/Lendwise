'use client';
import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { api, formatMoney, fmtDate, ApiError } from '@lending/api-client';
import { Alert, Button, Card, DataTable, ErrorAlert, Field, MoneyInput, Select, Input, Stat } from '@lending/ui';
import { useProducts, NeedCountry } from '@/components/ProductList';
import { useCountry } from '@/lib/country';
import { PageHero } from '@/components/site/PageHero';

function CalculatorInner() {
  const sp = useSearchParams();
  const { data: products, country } = useProducts();
  const { region, current } = useCountry();
  const [pid, setPid] = React.useState(sp.get('product') ?? '');
  const p = products?.find((x) => x.id === pid) ?? products?.[0];
  const [amount, setAmount] = React.useState<number | undefined>();
  const [term, setTerm] = React.useState<number | undefined>();
  const [freq, setFreq] = React.useState('');
  const [res, setRes] = React.useState<any>();
  const [err, setErr] = React.useState<ApiError | null>(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (p) { setPid(p.id); setAmount((a) => a ?? Math.round((p.minAmountMinor + p.maxAmountMinor) / 4 / 1000) * 1000); setTerm((t) => t ?? Math.min(Math.max(12, p.minTermPeriods), p.maxTermPeriods)); setFreq((f) => f || p.frequencies[0]); } }, [p?.id]); // eslint-disable-line
  const calc = async () => {
    if (!p || !amount || !term) return;
    setBusy(true); setErr(null);
    try { setRes(await api('/public/calculator', { body: { productId: p.id, amountMinor: amount, termPeriods: term, frequency: freq, country, region: region ?? undefined } })); }
    catch (e) { setErr(e as ApiError); setRes(undefined); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHero title="Loan calculator">An illustration using the same pricing engine as real offers. It is not an offer or a decision.</PageHero>
      <div className="wrap grid gap-6 py-10 sm:py-14 lg:grid-cols-3">
        <Card title="Your loan" className="lg:col-span-1 lg:sticky lg:top-24 lg:self-start">
          {!country ? <NeedCountry /> : !products?.length ? <Alert tone="warn">No loans are currently available in {current?.name ?? 'your location'}.</Alert> : (
            <div className="space-y-4">
              <Field label="Loan type" htmlFor="prod"><Select id="prod" value={pid} options={products.map((x) => ({ value: x.id, label: x.name }))} onChange={(e) => { setPid(e.target.value); setRes(undefined); }} /></Field>
              {p && <>
                <Field label="Amount" hint={`${formatMoney(p.minAmountMinor, p.currency)} – ${formatMoney(p.maxAmountMinor, p.currency)}`}><MoneyInput currency={p.currency} value={amount} onChange={setAmount} /></Field>
                <Field label="Number of repayments" hint={`${p.minTermPeriods} – ${p.maxTermPeriods}`}><Input type="number" min={p.minTermPeriods} max={p.maxTermPeriods} value={term ?? ''} onChange={(e) => setTerm(Number(e.target.value))} /></Field>
                <Field label="Repayment frequency"><Select value={freq} options={p.frequencies.map((f) => ({ value: f, label: f.replace(/_/g, ' ').toLowerCase() }))} onChange={(e) => setFreq(e.target.value)} /></Field>
                <Button className="w-full" loading={busy} onClick={calc}>Calculate</Button>
              </>}
              <ErrorAlert error={err} />
            </div>
          )}
        </Card>
        <div className="space-y-4 lg:col-span-2">
          {res ? (<>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Repayment" value={formatMoney(res.regularInstallmentMinor, res.currency)} hint={freq.toLowerCase()} />
              <Stat label={res.aprName} value={`${res.aprPct.toFixed(1)}%`} hint={`${res.rateType.toLowerCase()} rate ${res.annualRatePct.toFixed(2)}%`} />
              <Stat label="Total interest" value={formatMoney(res.totalInterestMinor, res.currency)} />
              <Stat label="Total repayable" value={formatMoney(res.totalRepayableMinor, res.currency)} hint={`cost of borrowing ${formatMoney(res.totalCostOfBorrowingMinor, res.currency)}`} />
            </div>
            <Alert tone="info">{res.disclaimer}</Alert>
            {!!res.upfrontCharges?.length && <Card title="Charges included in the cost"><ul className="text-sm">{res.upfrontCharges.map((c: any) => <li key={c.code} className="flex justify-between py-1"><span>{c.name} <span className="text-ink-500">({c.timing.toLowerCase().replace(/_/g, ' ')})</span></span><span className="tabular-nums">{formatMoney(c.amountMinor, res.currency)}</span></li>)}</ul></Card>}
            <Card title={`Repayment schedule (first ${res.schedulePreview.length} of ${res.installments})`} padded={false}>
              <DataTable dense rows={res.schedulePreview} columns={[{ key: 'n', header: '#' }, { key: 'dueDate', header: 'Due', render: (r: any) => fmtDate(r.dueDate) }, { key: 'principalMinor', header: 'Principal', align: 'right', render: (r: any) => formatMoney(r.principalMinor, res.currency) }, { key: 'interestMinor', header: 'Interest', align: 'right', render: (r: any) => formatMoney(r.interestMinor, res.currency) }, { key: 'totalMinor', header: 'Total', align: 'right', render: (r: any) => formatMoney(r.totalMinor, res.currency) }, { key: 'balanceMinor', header: 'Balance', align: 'right', render: (r: any) => formatMoney(r.balanceMinor, res.currency) }]} />
            </Card>
          </>) : <Card><p className="py-6 text-center text-[15px] text-ink-500">Enter your details and press Calculate to see an illustration.</p></Card>}
        </div>
      </div>
    </>
  );
}


export default function Calculator() {
  return <React.Suspense fallback={null}><CalculatorInner /></React.Suspense>;
}
