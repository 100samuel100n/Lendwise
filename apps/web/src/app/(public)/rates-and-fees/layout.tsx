import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Rates and fees', description: 'See representative rates, fees and how the cost of borrowing is shown for each loan in your country.', alternates: { canonical: '/rates-and-fees' }, openGraph: { url: '/rates-and-fees' } };

export default function Layout({ children }: { children: React.ReactNode }) { return children; }