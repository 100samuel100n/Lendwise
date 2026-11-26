import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Loan calculator: monthly payments and total cost', description: 'Work out your monthly payment, total interest and total cost for any loan amount and term. No credit check and no account needed.', alternates: { canonical: '/calculator' }, openGraph: { url: '/calculator' } };

export default function Layout({ children }: { children: React.ReactNode }) { return children; }