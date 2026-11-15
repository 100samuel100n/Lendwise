import type { Metadata } from 'next';
import { StepUpProvider } from '@lending/ui';
import { AuthGate } from '@/lib/admin/auth';
import { AppShell } from '@/components/admin/AppShell';

export const metadata: Metadata = { title: { default: 'Operations', template: '%s · Operations' }, robots: { index: false, follow: false } };
/** Staff console (/admin/*). Visitors without a staff session are redirected by the middleware and by AuthGate. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <StepUpProvider><AuthGate><AppShell>{children}</AppShell></AuthGate></StepUpProvider>;
}
