'use client';
import * as React from 'react';
import Link from 'next/link';
import { api, ApiError, fmtDate, useApi } from '@lending/api-client';
import { Alert, Badge, Button, Card, ErrorAlert, Field, Input, Select, Spinner, StatusBadge, useCountryMeta } from '@lending/ui';
import { BadgeCheck, Building2, CalendarDays, Globe2, Home, IdCard, KeyRound, Languages, LockKeyhole, Mail, MessageSquare, Phone, Plus, ShieldCheck, UserRound, Users } from 'lucide-react';

const initials = (n: string, e: string) => (n || e).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('') || '?';
const pretty = (v?: string | null) => (v ? v.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : '—');

function Row({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return <div className="flex items-start gap-3 py-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100"><Icon className="h-4 w-4" /></span><div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">{label}</p><div className="mt-0.5 text-sm text-ink-900">{children}</div></div></div>;
}
function Tile({ icon: Icon, title, status, hint, ok }: { icon: React.ComponentType<{ className?: string }>; title: string; status: React.ReactNode; hint: string; ok: boolean }) {
  return <div className={`rounded-2xl p-4 ring-1 ring-inset ${ok ? 'bg-gradient-to-br from-ok-50 to-white ring-ok-600/20' : 'bg-gradient-to-br from-warn-50 to-white ring-warn-600/20'}`}><div className="flex items-center justify-between"><span className={`grid h-9 w-9 place-items-center rounded-xl ${ok ? 'bg-ok-600 text-white' : 'bg-warn-600 text-white'}`}><Icon className="h-4 w-4" /></span>{status}</div><p className="mt-3 text-sm font-semibold text-ink-900">{title}</p><p className="mt-0.5 text-xs leading-relaxed text-ink-500">{hint}</p></div>;
}

export default function Profile() {
  const p = useApi<any>('/me/profile'); const biz = useApi<any[]>('/me/businesses'); const countries = useCountryMeta();
  const [b, setB] = React.useState<any>({}); const [err, setErr] = React.useState<ApiError | null>(null); const [m, setM] = React.useState<any>({}); const [show, setShow] = React.useState(false);
  if (!p.data) return <Spinner />;
  const d = p.data; const name = `${d.legalFirstName ?? ''} ${d.legalLastName ?? ''}`.trim(); const addr = d.addresses?.find((a: any) => a.kind === 'RESIDENTIAL') ?? d.addresses?.[0];
  const cname = (code?: string | null) => countries?.find((c) => c.code === code)?.name ?? code ?? '—';
  const idOk = d.identityStatus === 'VERIFIED'; const addrOk = d.addressStatus === 'VERIFIED';
  return (<div className="space-y-6">
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 via-ink-800 to-brand-900 p-6 text-white shadow-premium sm:p-8">
      <div aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-400/20 blur-3xl" />
      <div className="relative flex flex-wrap items-center gap-5">
        <span className="grid h-20 w-20 shrink-0 place-items-center rounded-3xl bg-gradient-to-br from-brand-300 to-brand-600 font-display text-3xl font-semibold text-ink-900 shadow-lg ring-4 ring-white/10">{initials(name, d.user.email)}</span>
        <div className="min-w-0 flex-1"><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-200">Your profile</p><h1 className="mt-1 truncate font-display text-3xl font-semibold tracking-tight">{name || 'Welcome'}</h1><p className="mt-0.5 truncate text-sm text-ink-200">{d.user.email}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs"><span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 ring-1 ring-inset ring-white/15"><Globe2 className="h-3.5 w-3.5" />{cname(d.countryOfResidence)}</span><span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 ring-1 ring-inset ring-white/15"><CalendarDays className="h-3.5 w-3.5" />Member since {fmtDate(d.createdAt)}</span>{idOk && <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-emerald-100 ring-1 ring-inset ring-emerald-300/30"><BadgeCheck className="h-3.5 w-3.5" />Identity verified</span>}</div></div>
      </div>
    </div>

    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Tile icon={IdCard} title="Identity" ok={idOk} status={<StatusBadge status={d.identityStatus} />} hint={idOk ? 'Your identity has been confirmed.' : 'Completed during your first application.'} />
      <Tile icon={Home} title="Address" ok={addrOk} status={<StatusBadge status={d.addressStatus} />} hint={addrOk ? 'Your address has been confirmed.' : 'We may ask for proof of address.'} />
      <Tile icon={Mail} title="Email" ok={!!d.user.emailVerifiedAt} status={<Badge tone={d.user.emailVerifiedAt ? 'ok' : 'warn'}>{d.user.emailVerifiedAt ? 'Verified' : 'Unverified'}</Badge>} hint="Used for sign-in and important notices." />
      <Tile icon={Phone} title="Mobile" ok={!!d.user.phoneVerifiedAt} status={<Badge tone={d.user.phoneVerifiedAt ? 'ok' : 'warn'}>{d.user.phoneVerifiedAt ? 'Verified' : 'Not verified'}</Badge>} hint="Used for security codes and alerts." />
    </div>

    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card title="Personal details"><div className="grid gap-x-8 divide-y divide-ink-100 sm:grid-cols-2 sm:divide-y-0">
          <div className="divide-y divide-ink-100"><Row icon={UserRound} label="Legal name">{name || 'Not added yet'}{d.middleName ? <span className="text-ink-500"> · {d.middleName}</span> : null}</Row><Row icon={CalendarDays} label="Date of birth">{fmtDate(d.dateOfBirth)}</Row><Row icon={Globe2} label="Country of residence">{cname(d.countryOfResidence)}</Row></div>
          <div className="divide-y divide-ink-100"><Row icon={Phone} label="Phone">{d.user.phone ?? 'Not added'}</Row><Row icon={Languages} label="Preferred language">{String(d.preferredLanguage ?? 'en').toUpperCase()}</Row><Row icon={Home} label="Residential address">{addr ? <>{addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}<br /><span className="text-ink-500">{[addr.city, addr.region, addr.postalCode].filter(Boolean).join(', ')} · {cname(addr.country)}</span></> : 'Not added yet'}</Row></div></div>
          <div className="mt-4 flex items-start gap-3 rounded-2xl bg-ink-50 p-4 text-sm text-ink-600 ring-1 ring-inset ring-ink-100"><MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" /><p>To change your legal name or date of birth, <Link href="/portal/messages" className="font-medium text-brand-700 hover:underline">send us a secure message</Link>. We will need to re-verify your identity.</p></div>
        </Card>

        <Card title="Identity documents on file">
          {d.identityRecords.length ? <ul className="divide-y divide-ink-100">{d.identityRecords.map((r: any) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-ink-900 text-white"><IdCard className="h-4 w-4" /></span><div><p className="text-sm font-medium text-ink-900">{pretty(r.documentType)}</p><p className="text-xs text-ink-500">{r.documentNumberMask ?? '••••'}{r.identifierMask ? ` · ${r.identifierType} ${r.identifierMask}` : ''}</p></div></div><div className="text-right text-xs text-ink-500"><p>Issued by {cname(r.issuingCountry)}</p>{r.expiryDate && <p>Expires {fmtDate(r.expiryDate)}</p>}</div></li>)}</ul>
            : <p className="text-sm text-ink-500">Nothing on file yet. You will add your documents when you start an application.</p>}
          <p className="mt-3 flex items-center gap-2 text-xs text-ink-500"><LockKeyhole className="h-3.5 w-3.5" />Full identity numbers are never shown here — they are stored encrypted in a separate vault.</p>
        </Card>

        <Card title={<span className="flex items-center gap-2"><Building2 className="h-4 w-4 text-brand-700" />Business profiles</span>} actions={<Button size="sm" variant="secondary" onClick={() => setShow(!show)}><Plus className="h-4 w-4" />Add a business</Button>}>
          <ul className="grid gap-3 sm:grid-cols-2">{biz.data?.map((x) => <li key={x.id} className="rounded-2xl bg-gradient-to-br from-white to-ink-50 p-4 ring-1 ring-inset ring-ink-200"><div className="flex items-start justify-between gap-2"><p className="font-semibold text-ink-900">{x.legalName}</p><StatusBadge status={x.kybStatus} /></div><p className="mt-0.5 text-xs text-ink-500">Reg. {x.registrationNumber}</p><p className="mt-3 flex items-center gap-1.5 text-xs text-ink-600"><Users className="h-3.5 w-3.5" />{x.members.length} {x.members.length === 1 ? 'person' : 'people'} on record</p></li>)}</ul>
          {!biz.data?.length && <p className="text-sm text-ink-500">No businesses added.</p>}
          {show && <div className="mt-5 space-y-4 border-t border-ink-100 pt-5"><ErrorAlert error={err} />
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Legal name"><Input value={b.legalName ?? ''} onChange={(e) => setB({ ...b, legalName: e.target.value })} /></Field><Field label="Registration number"><Input value={b.registrationNumber ?? ''} onChange={(e) => setB({ ...b, registrationNumber: e.target.value })} /></Field><Field label="Country"><Select value={b.country ?? ''} placeholder="Select…" options={(countries ?? []).map((c) => ({ value: c.code, label: c.name }))} onChange={(e) => setB({ ...b, country: e.target.value })} /></Field><Field label="Legal form"><Input value={b.legalForm ?? ''} onChange={(e) => setB({ ...b, legalForm: e.target.value })} /></Field></div>
            <Button onClick={async () => { setErr(null); try { await api('/me/businesses', { body: b }); setB({}); setShow(false); biz.reload(); } catch (e) { setErr(e as ApiError); } }}>Add business</Button>
            {biz.data?.[0] && <div className="border-t border-ink-100 pt-4"><p className="text-sm font-medium text-ink-900">Add a director or beneficial owner to {biz.data[0].legalName}</p><div className="mt-2 grid gap-3 sm:grid-cols-4"><Input placeholder="Email" value={m.email ?? ''} onChange={(e) => setM({ ...m, email: e.target.value })} /><Select value={m.role ?? 'BENEFICIAL_OWNER'} options={['DIRECTOR', 'BENEFICIAL_OWNER', 'AUTHORISED_REPRESENTATIVE', 'COMPANY_SECRETARY', 'ACCOUNTANT'].map((v) => ({ value: v, label: pretty(v) }))} onChange={(e) => setM({ ...m, role: e.target.value })} /><Input type="number" placeholder="Ownership %" onChange={(e) => setM({ ...m, ownershipPct: Number(e.target.value) })} /><Button variant="secondary" onClick={async () => { await api(`/me/businesses/${biz.data![0].id}/members`, { body: { role: 'BENEFICIAL_OWNER', ...m } }); biz.reload(); }}>Add person</Button></div><p className="mt-2 text-xs text-ink-500">Each owner above the legal threshold will be invited to verify their identity.</p></div>}</div>}
        </Card>
      </div>

      <aside className="space-y-6">
        <Card title="Keep your account safe">
          <ul className="space-y-1 text-sm">
            {[[KeyRound, 'Security & sign-in', 'Password, authenticator, passkeys', '/portal/security'], [ShieldCheck, 'Privacy & consents', 'Choose what we can do with your data', '/portal/privacy'], [MessageSquare, 'Secure messages', 'Talk to our team in private', '/portal/messages']].map(([I, t, h, href]: any) => <li key={href}><Link href={href} className="group flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-brand-50"><span className="grid h-9 w-9 place-items-center rounded-xl bg-ink-100 text-ink-700 transition group-hover:bg-brand-600 group-hover:text-white"><I className="h-4 w-4" /></span><span><span className="block font-medium text-ink-900">{t}</span><span className="block text-xs text-ink-500">{h}</span></span></Link></li>)}
          </ul>
        </Card>
        <Alert tone="info" title="Your data is protected">Identity numbers, documents and recordings are encrypted and kept in a separate vault. Our staff see masked values only.</Alert>
      </aside>
    </div>
  </div>);
}