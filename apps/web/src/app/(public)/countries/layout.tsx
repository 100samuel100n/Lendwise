import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Countries where you can borrow', description: 'See every country we lend in, the loan types available there, and which markets are opening next.', alternates: { canonical: '/countries' }, openGraph: { url: '/countries' } };

export default function Layout({ children }: { children: React.ReactNode }) { return children; }