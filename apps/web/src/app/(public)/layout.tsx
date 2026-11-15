import { CountryProvider } from '@/lib/country';
import { Header, Footer } from '@/components/SiteChrome';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Skip to content</a>
      <CountryProvider><Header /><main id="main">{children}</main><Footer /></CountryProvider>
    </>
  );
}
