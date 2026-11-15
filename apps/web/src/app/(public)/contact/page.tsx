'use client';
import * as React from 'react';
import { api } from '@lending/api-client';
import { Alert, Card } from '@lending/ui';
export default function Contact() {
  const [co, setCo] = React.useState<any>();
  React.useEffect(() => { api('/public/company').then(setCo).catch(() => undefined); }, []);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12"><h1 className="text-3xl font-semibold">Contact us</h1>
      <div className="mt-6 space-y-4">
        <Card title="Existing customers"><p className="text-sm text-ink-600">The fastest and most secure way is a <strong>secure message</strong> from your portal. We will never ask for passwords or one-time codes.</p></Card>
        <Card title="General enquiries"><p className="text-sm text-ink-600">Email {co?.supportEmail ?? 'our support team'}. Please do not send identity documents, account numbers or other sensitive details by email.</p></Card>
        <Card title="Privacy & data protection"><p className="text-sm text-ink-600">Data protection enquiries: {co?.dpoEmail ?? 'our privacy team'}. You can also make a request from your portal.</p></Card>
        <Alert tone="info">Phone support hours and numbers are shown for your country once your market is live.</Alert>
      </div></div>
  );
}
