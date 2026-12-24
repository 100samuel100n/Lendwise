import type { Metadata } from 'next';

/** Sign-in, registration and password pages are for people, not search results. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) { return children; }