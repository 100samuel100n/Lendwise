import { Check } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
export const metadata = { title: 'About us', description: 'Who we are and how we lend: a digital lender focused on responsible, transparent credit with clear costs and fair treatment.', alternates: { canonical: '/about' }, openGraph: { url: '/about' } };
const PRINCIPLES = ['Affordability before approval', 'Plain-language, itemised costs', 'Human review of adverse and automated decisions', 'Protection and fair treatment of vulnerable customers', 'Security and privacy by design'];
export default function About() {
  return (
    <>
      <PageHero title="About us">A digital lender focused on responsible, transparent credit.</PageHero>
      <div className="wrap section grid gap-12 lg:grid-cols-[1.1fr_.9fr] lg:gap-20">
        <p className="max-w-xl text-lg leading-8 text-ink-700">Our platform is built so each market follows its own approved rules, every decision can be explained, and customers stay in control of their data.</p>
        <div>
          <h2 className="font-display text-3xl font-normal text-ink-900">Our principles</h2>
          <ul className="mt-6 divide-y divide-ink-200 border-y border-ink-200">{PRINCIPLES.map((p) => <li key={p} className="flex items-start gap-3 py-4 text-[17px] leading-7 text-ink-800"><Check className="mt-1.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />{p}</li>)}</ul>
        </div>
      </div>
    </>
  );
}
