import type { Metadata } from 'next';

const T: Record<string, [string, string]> = {
  privacy: ['Privacy notice', 'How we collect, use, protect and share your personal data, and the rights you have over it.'],
  terms: ['Website terms', 'The terms for using this website.'],
  cookies: ['Cookies', 'What this website stores on your device and why.'],
};
export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const t = T[params.slug];
  if (!t) return { title: 'Legal', robots: { index: false } };
  return { title: t[0], description: t[1], alternates: { canonical: `/legal/${params.slug}` }, openGraph: { url: `/legal/${params.slug}` } };
}
export default function Layout({ children }: { children: React.ReactNode }) { return children; }