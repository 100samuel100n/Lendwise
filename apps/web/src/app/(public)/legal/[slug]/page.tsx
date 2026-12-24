'use client';
import { useApi } from '@lending/api-client';
import { Alert, Spinner } from '@lending/ui';
import { useCountry } from '@/lib/country';
import { PageHero } from '@/components/site/PageHero';

export default function Legal({ params }: { params: { slug: string } }) {
  const { country } = useCountry();
  const isPrivacy = params.slug === 'privacy';
  const { data, loading } = useApi<any>(isPrivacy && country ? `/public/privacy-notice?country=${country}&lang=en` : null);
  return (
    <>
      <PageHero title={params.slug === 'terms' ? 'Website terms' : params.slug === 'cookies' ? 'Cookies' : 'Privacy notice'} />
      <div className="wrap-narrow section">
        {isPrivacy ? (!country ? <Alert tone="info">Select your country to see the privacy notice that applies to you.</Alert> : loading ? <Spinner /> : data ? <article className="prose-legal whitespace-pre-wrap text-[15px] leading-7">{data.content}</article> : <Alert tone="warn">The privacy notice for your country has not been published yet.</Alert>)
          : params.slug === 'cookies' ? <div className="prose-legal"><p>This website uses only strictly necessary storage: your selected country and a random device identifier used for security. We do not use advertising or third-party tracking cookies on this site.</p></div>
          : <div className="prose-legal"><p>Information on this website is general and not an offer. Illustrations are non-binding. Terms for your loan are set out in your personal agreement.</p></div>}
      </div>
    </>
  );
}
