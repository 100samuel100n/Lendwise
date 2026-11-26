import { JsonLd } from '@/components/JsonLd';
import { faqLd } from '@/lib/seo';
export const metadata = { title: 'Frequently asked questions', description: 'Answers about applying, identity checks, credit checks, repayments, early settlement, hardship support and your data.', alternates: { canonical: '/faq' }, openGraph: { url: '/faq' } };
const FAQ: [string, string][] = [
  ['Will checking my options affect my credit score?', 'Using the calculator or the eligibility check does not touch your credit file. A credit report is only requested after you give explicit permission during an application.'],
  ['Why do you ask for my national ID number so late?', 'We only request national identification numbers at the identity step, where we explain why, validate the format and store it in an encrypted vault. We do not ask for it at sign-up.'],
  ['Who decides on my application?', 'Some low-risk applications can be approved automatically where the law allows. Refusals and referrals are always reviewed by a person, and you can ask for a person to review any automated decision.'],
  ['Can I repay early?', 'Whether an early-repayment fee applies, and how much, depends on your loan and country. You can request a settlement quote at any time in your portal.'],
  ['What if I cannot make a payment?', 'Contact us as soon as possible. We offer hardship options such as payment holidays, reduced payments or term changes where appropriate. Collections contact follows strict rules about timing and frequency.'],
  ['Why is my country or state not listed?', 'Lending rules differ by jurisdiction. We open a market only after compliance has approved its requirements. Check back or join the waitlist via Contact.'],
  ['How can I see or delete my data?', 'Use the Privacy section of your portal to access, export, correct, restrict or request deletion. Some records must be kept for the legally required period; we will explain any limits.'],
];
export default function Faq() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12"><JsonLd data={faqLd(FAQ)} /><h1 className="text-3xl font-semibold">Frequently asked questions</h1>
      <div className="mt-6 divide-y divide-ink-200 rounded-xl bg-white ring-1 ring-ink-100">{FAQ.map(([q, a]) => <details key={q} className="group p-4"><summary className="cursor-pointer list-none font-medium text-ink-900">{q}</summary><p className="mt-2 text-sm text-ink-600">{a}</p></details>)}</div></div>
  );
}