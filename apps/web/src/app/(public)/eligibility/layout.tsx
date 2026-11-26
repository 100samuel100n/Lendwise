import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Check your eligibility without affecting your credit score', description: 'Answer a few questions to see which loans you may qualify for. It does not touch your credit file.', alternates: { canonical: '/eligibility' }, openGraph: { url: '/eligibility' } };

export default function Layout({ children }: { children: React.ReactNode }) { return children; }