'use client';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { Check, Lock, ShieldCheck, X } from 'lucide-react';

/**
 * Full-screen scanner chrome shared by the document and face scanners.
 * Dark, calm "secure vault" look: soft brand glow, glass header, numbered progress rail and a reassurance bar.
 */
export function ScannerOverlay({ title, subtitle, eyebrow = 'Secure identity check', onClose, steps, children, footer }: { title: string; subtitle?: string; eyebrow?: string; onClose: () => void; steps?: { label: string; state: 'done' | 'current' | 'todo' }[]; children: React.ReactNode; footer?: React.ReactNode }) {
  React.useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', k); }; }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-[#06131f] text-white" role="dialog" aria-modal="true" aria-label={title}>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 -top-40 h-[28rem] w-[28rem] rounded-full bg-brand-500/25 blur-[110px]" />
        <div className="absolute -bottom-48 -right-24 h-[30rem] w-[30rem] rounded-full bg-accent-500/10 blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.05),transparent_60%)]" />
      </div>
      <div className="relative mx-auto flex h-full w-full max-w-4xl flex-col px-4 pb-4 pt-4 sm:px-6 sm:pb-6 sm:pt-6">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-200 ring-1 ring-inset ring-white/10"><ShieldCheck className="h-3 w-3" />{eyebrow}</p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
            {subtitle && <p className="mt-1 max-w-xl text-sm text-ink-300">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close scanner" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/[0.07] ring-1 ring-inset ring-white/10 transition hover:bg-white/15"><X className="h-5 w-5" /></button>
        </header>
        {steps && (
          <ol className="mt-4 flex items-center gap-2" aria-label="Progress">
            {steps.map((s, i) => (
              <React.Fragment key={s.label + i}>
                <li className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs font-medium ring-1 ring-inset transition ${s.state === 'current' ? 'bg-white text-ink-900 ring-white shadow-[0_0_0_4px_rgba(255,255,255,0.12)]' : s.state === 'done' ? 'bg-emerald-400/15 text-emerald-200 ring-emerald-300/30' : 'bg-white/[0.04] text-ink-300 ring-white/10'}`}>
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold ${s.state === 'current' ? 'bg-ink-900 text-white' : s.state === 'done' ? 'bg-emerald-400 text-ink-900' : 'bg-white/10'}`}>{s.state === 'done' ? <Check className="h-3 w-3" /> : i + 1}</span>{s.label}
                </li>
                {i < steps.length - 1 && <span aria-hidden className={`h-px w-4 flex-1 max-w-10 ${s.state === 'done' ? 'bg-emerald-300/50' : 'bg-white/15'}`} />}
              </React.Fragment>
            ))}
          </ol>
        )}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-between gap-3 pb-2">{footer}</footer>}
        <p className="mt-1 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink-400"><Lock className="h-3 w-3" />Encrypted in transit and at rest · used only to verify your identity</p>
      </div>
    </div>, document.body);
}

/** Sized to the camera's real aspect ratio so overlay coordinates line up exactly with video pixels. */
export function Stage({ size, children, className = '' }: { size: { w: number; h: number }; children: React.ReactNode; className?: string }) {
  return <div className={`relative mx-auto overflow-hidden rounded-[28px] bg-black shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/15 ${className}`} style={{ aspectRatio: `${size.w}/${size.h}`, width: `min(100%, calc(62vh * ${size.w / size.h}))` }}>{children}</div>;
}

export function StatusChip({ tone, children }: { tone: 'info' | 'warn' | 'ok'; children: React.ReactNode }) {
  const c = tone === 'ok' ? 'bg-emerald-400 text-ink-900' : tone === 'warn' ? 'bg-amber-300 text-ink-900' : 'bg-black/55 text-white ring-1 ring-inset ring-white/15';
  return <div aria-live="polite" role="status" className={`pointer-events-none absolute left-1/2 top-3 z-10 max-w-[92%] -translate-x-1/2 rounded-full px-4 py-2 text-center text-sm font-semibold shadow-lg backdrop-blur-md transition-colors ${c}`}>{children}</div>;
}

export function ShutterFlash({ on }: { on: boolean }) { return <div aria-hidden className={`pointer-events-none absolute inset-0 z-20 bg-white transition-opacity duration-150 ${on ? 'opacity-80' : 'opacity-0'}`} />; }
export function ProgressBar({ value, tone = 'ok' }: { value: number; tone?: 'ok' | 'info' }) {
  return <div className="pointer-events-none absolute inset-x-8 bottom-5 z-10 h-1.5 overflow-hidden rounded-full bg-white/20 backdrop-blur"><div className={`h-full rounded-full transition-all duration-100 ${tone === 'ok' ? 'bg-gradient-to-r from-emerald-300 to-emerald-400' : 'bg-white'}`} style={{ width: `${Math.round(value * 100)}%` }} /></div>;
}

/** Premium launcher card used on the identity step: icon medallion, title, what-to-expect line, status and a primary action. */
export function CaptureCard({ icon, title, description, done, doneLabel, action, tone = 'brand', children }: { icon: React.ReactNode; title: string; description: React.ReactNode; done?: boolean; doneLabel?: React.ReactNode; action: React.ReactNode; tone?: 'brand' | 'locked'; children?: React.ReactNode }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl p-5 ring-1 ring-inset transition ${done ? 'bg-gradient-to-br from-ok-50 to-white ring-ok-600/25' : tone === 'locked' ? 'bg-ink-50 ring-ink-200' : 'bg-gradient-to-br from-white to-brand-50/60 ring-ink-200 shadow-card'}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl shadow-sm ring-1 ring-inset ${done ? 'bg-ok-600 text-white ring-ok-700/30' : tone === 'locked' ? 'bg-ink-200 text-ink-500 ring-ink-300' : 'bg-gradient-to-br from-brand-500 to-brand-800 text-white ring-brand-900/20'}`}>{done ? <Check className="h-6 w-6" /> : icon}</span>
          <div className="min-w-0">
            <p className="font-semibold text-ink-900">{title}</p>
            <p className="mt-0.5 max-w-md text-xs leading-relaxed text-ink-500">{description}</p>
            {done && doneLabel && <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium text-ok-700">{doneLabel}</div>}
          </div>
        </div>
        <div className="shrink-0">{action}</div>
      </div>
      {children}
    </div>
  );
}