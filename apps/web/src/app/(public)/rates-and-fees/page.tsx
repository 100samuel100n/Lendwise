'use client';
import { formatMoney } from '@lending/api-client';
import { Alert, Card, DataTable } from '@lending/ui';
import { useProducts, NeedCountry } from '@/components/ProductList';
import { useCountry } from '@/lib/country';

export default function Rates() {
  const { data, country } = useProducts();
  const { current } = useCountry();
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Rates, fees & charges</h1>
      <p className="mt-2 max-w-3xl text-ink-600">The costs that apply to every loan we offer in your location. The rate you receive depends on your application; the {current?.aprName ?? 'APR'} and total cost are always shown before you accept.</p>
      <div className="mt-6 space-y-4">
        {!country ? <NeedCountry /> : (
          <Card padded={false}>
            <DataTable rows={data} empty="No loans are available here yet" columns={[
              { key: 'name', header: 'Loan' },
              { key: 'rate', header: 'Representative rate', render: (p: any) => `${p.representativeRatePct.toFixed(2)}% (${p.rateType.toLowerCase()})` },
              { key: 'amt', header: 'Amount', render: (p: any) => `${formatMoney(p.minAmountMinor, p.currency)} – ${formatMoney(p.maxAmountMinor, p.currency)}` },
              { key: 'fees', header: 'Fees', render: (p: any) => (p.fees.length ? p.fees.map((f: any) => `${f.name}: ${f.kind === 'PERCENT_OF_PRINCIPAL' ? f.pct + '%' : formatMoney(f.amountMinor, p.currency)}`).join('; ') : 'None') },
              { key: 'er', header: 'Early repayment', render: (p: any) => (p.earlyRepayment.allowed ? (p.earlyRepayment.feeType === 'NONE' ? 'No fee' : 'Fee may apply') : 'Not allowed') },
            ]} />
          </Card>
        )}
        <Alert tone="info" title="Late or missed payments">Late-payment charges, where they apply, are stated in your loan agreement and are never applied while a hardship request or dispute is being reviewed. If you are struggling to pay, contact us early.</Alert>
      </div>
    </div>
  );
}
