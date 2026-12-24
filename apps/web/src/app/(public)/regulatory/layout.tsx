import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Regulatory information', description: 'Regulatory information for the markets we serve.', alternates: { canonical: '/regulatory' }, openGraph: { url: '/regulatory' } };

export default function Layout({ children }: { children: React.ReactNode }) { return children; }