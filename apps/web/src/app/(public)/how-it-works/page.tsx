import { APPLICATION_STEPS } from '@lending/shared';
export const metadata = { title: 'How it works: apply for a loan online', description: 'See each step from choosing a loan to getting funds: secure ID check, affordability review, clear offer and e-signing.', alternates: { canonical: '/how-it-works' }, openGraph: { url: '/how-it-works' } };
export default function How() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-semibold">How it works</h1>
      <p className="mt-2 text-ink-600">A guided, step-by-step application. We explain why we ask for each piece of information and only ask for what applies to you.</p>
      <ol className="mt-8 space-y-4">
        {APPLICATION_STEPS.map((s) => (
          <li key={s.key} className="flex gap-4 rounded-xl bg-white p-4 ring-1 ring-ink-100"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white">{s.n}</span><div><h2 className="font-semibold">{s.title}</h2><p className="mt-1 text-sm text-ink-600">{s.why}</p></div></li>
        ))}
      </ol>
      <h2 className="mt-12 text-xl font-semibold">After you apply</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink-700">
        <li>We run identity, compliance and affordability checks. Some decisions are automated; you can always ask for a person to review.</li>
        <li>If approved you receive a personal offer with the total cost, {''}APR and schedule. You can take your time to read it.</li>
        <li>You confirm with an extra security check, then funds are sent to a verified bank account in your name.</li>
        <li>Repay through your portal; early repayment quotes are always available.</li>
      </ul>
    </div>
  );
}