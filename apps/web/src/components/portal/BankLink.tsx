'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, fmtDate } from '@lending/api-client';
import { COUNTRY_BY_CODE } from '@lending/shared';
import { Alert, Button, ErrorAlert } from '@lending/ui';

type Bank = { id: string; name: string; color?: string };
type Country = { id: string; name: string; flag?: string; banks: Bank[] };
type LinkResult = { country: string; bank: string; bankName: string; accountMask?: string; refId?: string; method?: string };

declare global {
  interface Window {
    LENDING_MANIFEST?: { countries: Country[] };
    LENDING_CONFIG?: Record<string, unknown>;
    LendingAggregator?: { create: (name?: string) => any };
  }
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[data-open-banking="${src}"]`) as HTMLScriptElement | null;
    if (existing?.dataset.loaded === 'true') return resolve();
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Could not load ${src}`)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.openBanking = src;
    script.onload = () => { script.dataset.loaded = 'true'; resolve(); };
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(script);
  });
}

export type BankLinkRequest = { requestId: string; applicationId: string; reference: string; country: string; productName: string; text: string; reason: string; dueDate?: string };

export function BankLink({ request }: { request: BankLinkRequest }) {
  const router = useRouter();
  const frameRef = React.useRef<HTMLIFrameElement>(null);
  const modalRef = React.useRef<HTMLDivElement>(null);
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  const subtitleRef = React.useRef<HTMLParagraphElement>(null);
  const statusRef = React.useRef<HTMLParagraphElement>(null);
  const adapterRef = React.useRef<any>(null);
  const [countries, setCountries] = React.useState<Country[]>([]);
  const [country, setCountry] = React.useState('');
  const [bank, setBank] = React.useState('');
  const [consent, setConsent] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [status, setStatus] = React.useState('Choose your country and bank to continue.');
  const [error, setError] = React.useState<ApiError | Error | null>(null);

  const selectedCountry = countries.find((c) => c.id === country);
  const selectedBank = selectedCountry?.banks.find((b) => b.id === bank);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        window.LENDING_CONFIG = { adapter: 'local', countriesPath: '/open-banking/countries/', successCloseDelayMs: 1100 };
        await loadScript('/open-banking/assets/manifest.js');
        await loadScript('/open-banking/assets/aggregator.js');
        if (!alive) return;
        const list = window.LENDING_MANIFEST?.countries ?? [];
        setCountries(list);
        // The banking package keys countries by name, the application by ISO code.
        const home = list.find((c) => c.name === COUNTRY_BY_CODE[request.country]?.name);
        if (home) setCountry(home.id);
        const adapter = window.LendingAggregator?.create('local');
        if (!adapter) throw new Error('The bank-linking service could not be initialized.');
        adapter.init({ elements: { modal: modalRef.current, frame: frameRef.current, title: titleRef.current, subtitle: subtitleRef.current, status: statusRef.current } });
        adapter.onStatus((s: any) => { if (alive && s?.text) setStatus(s.text); });
        adapter.onSuccess(async (result: LinkResult) => {
          if (!alive) return;
          setModalOpen(false);
          setBusy(true);
          setError(null);
          try {
            await api(`/me/applications/${request.applicationId}/information-requests/${request.requestId}/bank-link`, {
              body: {
                country: result.country,
                bank: result.bank,
                bankName: result.bankName,
                linkedAt: new Date().toISOString(),
                accountMask: result.accountMask,
                referenceId: result.refId,
                simulated: true,
              },
            });
            setStatus('Bank linked. Returning to your dashboard…');
            router.replace('/portal/dashboard');
          } catch (e) {
            setError(e as ApiError);
            setStatus('The bank was linked, but we could not save it to your application. Please retry.');
          } finally {
            if (alive) setBusy(false);
          }
        });
        adapter.onCancel(() => { if (alive) { setModalOpen(false); setStatus('Connection cancelled. You can try again when ready.'); } });
        adapter.onError((e: any) => { if (alive) { setModalOpen(false); setError(new Error(e?.message ?? 'The bank connection failed.')); setStatus('Connection failed. Please try again.'); } });
        adapterRef.current = adapter;
        setReady(true);
      } catch (e) {
        if (alive) setError(e as Error);
      }
    })();
    return () => { alive = false; adapterRef.current?.close?.(); };
  }, [request.applicationId, request.requestId, request.country, router]);

  const connect = () => {
    if (!selectedCountry || !selectedBank || !consent || !adapterRef.current) return;
    setError(null);
    setModalOpen(true);
    adapterRef.current.open({
      country: selectedCountry.id,
      bank: selectedBank.id,
      bankName: selectedBank.name,
      sessionId: `app-${request.applicationId}-${Date.now().toString(36)}`,
      refId: request.reference,
    });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-ink-200 bg-ink-50/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Request for information</p><h2 className="mt-1 text-lg font-semibold text-ink-900">{request.text}</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-ink-600">{request.reason}. Choose the country and bank where your account is held.</p><p className="mt-1 text-xs text-ink-500">Application {request.reference} · {request.productName}{request.dueDate ? ` · please respond by ${fmtDate(request.dueDate)}` : ''}</p></div>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-600 ring-1 ring-ink-200">Read-only access</span>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-ink-800">Country</span>
            <select value={country} onChange={(e) => { setCountry(e.target.value); setBank(''); }} className="h-11 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm text-ink-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100">
              <option value="">Select your country</option>{countries.map((c) => <option key={c.id} value={c.id}>{c.flag ? `${c.flag} ` : ''}{c.name}</option>)}
            </select>
          </label>
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-ink-800">Bank</span>
            <select value={bank} disabled={!selectedCountry} onChange={(e) => setBank(e.target.value)} className="h-11 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm text-ink-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-ink-100 disabled:text-ink-400">
              <option value="">{selectedCountry ? 'Select your bank' : 'Select a country first'}</option>{selectedCountry?.banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        </div>
        {selectedBank && <div className="mt-4 flex items-center gap-3 rounded-xl border border-ink-200 bg-white p-3"><span className="h-9 w-9 rounded-lg" style={{ background: selectedBank.color ?? '#334155' }} /><div><p className="text-sm font-semibold text-ink-900">{selectedBank.name}</p><p className="text-xs text-ink-500">{selectedCountry?.name}</p></div></div>}
      </div>

      <div className="rounded-2xl border border-ink-200 p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-ink-900">Your permission</h3>
        <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm leading-6 text-ink-700">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-brand-700" />
          <span>I authorise read-only access to the account information needed to assess this application, such as account holder details, balances and transaction history. I understand I can cancel the connection at any time.</span>
        </label>
        <ul className="mt-4 space-y-2 border-t border-ink-100 pt-4 text-xs text-ink-500">
          <li className="flex gap-2"><span className="text-ok-600">✓</span> We cannot move money or make payments.</li>
          <li className="flex gap-2"><span className="text-ok-600">✓</span> Your bank credentials are not entered into the lending platform.</li>
          <li className="flex gap-2"><span className="text-ok-600">✓</span> You can stop the process before completing the bank sign-in.</li>
        </ul>
      </div>

      <ErrorAlert error={error as ApiError | null} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" onClick={() => router.push('/portal/dashboard')}>Not now</Button>
        <Button loading={busy} disabled={!ready || !selectedBank || !consent || busy} onClick={connect}>Connect bank account</Button>
      </div>
      <Alert tone="info" title="Demonstration bank connection">This supplied banking package is a local simulation. Use test data only; it is not connected to a live open-banking provider and does not collect or transmit real banking credentials.</Alert>

      <div ref={modalRef} hidden={!modalOpen} aria-hidden={!modalOpen} className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-950/70 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Secure bank sign-in">
        <div className="flex h-[min(90vh,760px)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
          <header className="flex items-center justify-between border-b border-ink-200 px-4 py-3">
            <div className="min-w-0"><h2 ref={titleRef} className="truncate text-sm font-semibold text-ink-900">Secure bank sign-in</h2><p ref={subtitleRef} className="text-xs text-ink-500">Bank authentication</p></div>
            <button type="button" onClick={() => adapterRef.current?.cancel('closed_by_user')} className="rounded-lg px-3 py-2 text-sm text-ink-600 hover:bg-ink-100">Close</button>
          </header>
          <p ref={statusRef} className="border-b border-ink-100 bg-ink-50 px-4 py-2 text-xs text-ink-600" aria-live="polite">Opening secure bank window…</p>
          <iframe ref={frameRef} title="Bank sign-in simulation" className="min-h-0 w-full flex-1 border-0 bg-white" sandbox="allow-forms allow-scripts allow-same-origin allow-popups" />
          <footer className="border-t border-ink-100 px-4 py-2 text-[11px] text-ink-500">You are completing a simulated bank sign-in. Do not enter real banking credentials.</footer>
        </div>
      </div>
    </div>
  );
}
