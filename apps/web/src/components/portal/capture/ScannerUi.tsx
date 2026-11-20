'use client';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';

/** Full-screen scanner chrome shared by the document and liveness scanners. */
export function ScannerOverlay({ title, subtitle, onClose, steps, children, footer }: { title: string; subtitle?: string; onClose: () => void; steps?: { label: string; state: 'done' | 'current' | 'todo' }[]; children: React.ReactNode; footer?: React.ReactNode }) {
  React.useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', k); }; }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col bg-ink-900/95 text-white backdrop-blur-md" role="dialog" aria-modal="true" aria-label={title}>
      <div className="mx-auto flex h-full w-full max-w-4xl flex-col px-3 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-5">
        <header className="flex items-start justify-between gap-3">
          <div><h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>{subtitle && <p className="mt-0.5 text-sm text-ink-300">{subtitle}</p>}</div>
          <button type="button" onClick={onClose} aria-label="Close scanner" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"><X className="h-5 w-5" /></button>
        </header>
        {steps && <ol className="mt-3 flex gap-2">{steps.map((s) => <li key={s.label} className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition ${s.state === 'current' ? 'bg-white text-ink-900 ring-white' : s.state === 'done' ? 'bg-ok-600/20 text-emerald-300 ring-emerald-400/30' : 'bg-white/5 text-ink-300 ring-white/10'}`}>{s.state === 'done' && <Check className="h-3.5 w-3.5" />}{s.label}</li>)}</ol>}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 py-3">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-between gap-3">{footer}</footer>}
      </div>
    </div>, document.body);
}

/** Sized to the camera's real aspect ratio so overlay coordinates line up exactly with video pixels. */
export function Stage({ size, children, className = '' }: { size: { w: number; h: number }; children: React.ReactNode; className?: string }) {
  return <div className={`relative mx-auto overflow-hidden rounded-3xl bg-black shadow-premium ring-1 ring-white/10 ${className}`} style={{ aspectRatio: `${size.w}/${size.h}`, width: `min(100%, calc(66vh * ${size.w / size.h}))` }}>{children}</div>;
}

export function StatusChip({ tone, children }: { tone: 'info' | 'warn' | 'ok'; children: React.ReactNode }) {
  const c = tone === 'ok' ? 'bg-emerald-500/90 text-white' : tone === 'warn' ? 'bg-amber-400/95 text-ink-900' : 'bg-black/60 text-white';
  return <div aria-live="polite" role="status" className={`pointer-events-none absolute left-1/2 top-3 z-10 max-w-[92%] -translate-x-1/2 rounded-full px-4 py-2 text-center text-sm font-semibold shadow-lg backdrop-blur transition-colors ${c}`}>{children}</div>;
}

export function ShutterFlash({ on }: { on: boolean }) { return <div aria-hidden className={`pointer-events-none absolute inset-0 z-20 bg-white transition-opacity duration-150 ${on ? 'opacity-80' : 'opacity-0'}`} />; }
export function ProgressBar({ value, tone = 'ok' }: { value: number; tone?: 'ok' | 'info' }) {
  return <div className="pointer-events-none absolute inset-x-6 bottom-4 z-10 h-1.5 overflow-hidden rounded-full bg-white/20"><div className={`h-full rounded-full transition-all duration-100 ${tone === 'ok' ? 'bg-emerald-400' : 'bg-white'}`} style={{ width: `${Math.round(value * 100)}%` }} /></div>;
}
