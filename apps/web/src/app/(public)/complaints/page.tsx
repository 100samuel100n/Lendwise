import { buttonStyles } from '@lending/ui';
import { PageHero } from '@/components/site/PageHero';
export const metadata = { title: 'Complaints and how we resolve them', description: 'How to make a complaint, how long we take to respond, and where to take it if you are not satisfied.', alternates: { canonical: '/complaints' }, openGraph: { url: '/complaints' } };
export default function Complaints() {
  return (
    <>
      <PageHero title="Making a complaint">We want to hear when we get something wrong. You can complain at any time and it will not affect how we treat you.</PageHero>
      <div className="wrap-narrow section">
        <div className="prose-legal">
          <h2>How to complain</h2>
          <ul><li>Sign in to your portal and choose <strong>Support → Make a complaint</strong>.</li><li>Or write to us using the contact details on our Contact page.</li></ul>
          <h2>What happens next</h2>
          <ul><li>We acknowledge your complaint and give you a reference.</li><li>A person who was not involved investigates and replies in writing within the timescale required in your country.</li><li>If you are not satisfied, you may be able to refer it to an independent body or regulator. We will tell you which one applies to you in our response.</li></ul>
          <p>If you are in vulnerable circumstances, tell us — we will adapt how we communicate with you.</p>
        </div>
        <a href="/portal/support" className={buttonStyles({ size: 'lg', className: 'mt-10' })}>Make a complaint</a>
      </div>
    </>
  );
}
