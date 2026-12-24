import type { Metadata } from 'next';
import { StepUpProvider } from '@lending/ui';
import { AuthGate } from '@/lib/portal/auth';
import { AppShell } from '@/components/portal/AppShell';

export const metadata: Metadata = { title: { default: 'Customer portal', template: '%s · Customer portal' }, robots: { index: false, follow: false } };
/** Customer area (/portal/*). Signed-out visitors and staff are redirected by the middleware and by AuthGate. */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <StepUpProvider><AuthGate><AppShell>{children}</AppShell></AuthGate></StepUpProvider>;
}
