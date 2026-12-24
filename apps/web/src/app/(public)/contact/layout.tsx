import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Contact us', description: 'Get in touch about an application, an existing loan, a complaint or a privacy request.', alternates: { canonical: '/contact' }, openGraph: { url: '/contact' } };

export default function Layout({ children }: { children: React.ReactNode }) { return children; }