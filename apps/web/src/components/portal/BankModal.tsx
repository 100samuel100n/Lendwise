'use client';
import * as React from 'react';

type Props = {
  open: boolean;
  onClose: () => void;
  modalRef: React.RefObject<HTMLDivElement>;
  frameRef: React.RefObject<HTMLIFrameElement>;
  titleRef: React.RefObject<HTMLHeadingElement>;
  subtitleRef: React.RefObject<HTMLParagraphElement>;
  statusRef: React.RefObject<HTMLParagraphElement>;
};

/** The bank sign-in window: resizable (drag the corner or use the arrow keys on it), maximisable and scrollable. */
export function BankModal({ open, onClose, modalRef, frameRef, titleRef, subtitleRef, statusRef }: Props) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const [size, setSize] = React.useState({ w: 768, h: 760 });
  const [max, setMax] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  const current = () => ({ w: panelRef.current?.offsetWidth ?? size.w, h: panelRef.current?.offsetHeight ?? size.h });
  const resize = (w: number, h: number) =>
    setSize({ w: Math.max(320, Math.min(w, window.innerWidth - 16)), h: Math.max(360, Math.min(h, window.innerHeight - 16)) });
  const stop = () => { drag.current = null; setDragging(false); };

  // `hidden` lives on a wrapper with no display class: a class such as `flex` would override it and keep the popup on screen.
  return (
    <div ref={modalRef} hidden={!open} aria-hidden={!open}>
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-950/70 p-2 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Secure bank sign-in"
        onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={panelRef} className="relative flex max-h-full max-w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          style={max ? { width: '100%', height: '100%' } : { width: size.w, height: size.h }}>
          <header className="flex items-center justify-between gap-2 border-b border-ink-200 px-4 py-3">
            <div className="min-w-0"><h2 ref={titleRef} className="truncate text-sm font-semibold text-ink-900">Secure bank sign-in</h2><p ref={subtitleRef} className="text-xs text-ink-500">Bank authentication</p></div>
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={() => setMax((m) => !m)} className="rounded-lg px-3 py-2 text-sm text-ink-600 hover:bg-ink-100">{max ? 'Restore' : 'Maximise'}</button>
              <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-ink-600 hover:bg-ink-100">Close</button>
            </div>
          </header>
          <p ref={statusRef} className="border-b border-ink-100 bg-ink-50 px-4 py-2 text-xs text-ink-600" aria-live="polite">Opening secure bank window…</p>
          <iframe ref={frameRef} title="Bank sign-in simulation" className={`min-h-0 w-full flex-1 border-0 bg-white ${dragging ? 'pointer-events-none' : ''}`} sandbox="allow-forms allow-scripts allow-same-origin allow-popups" />
          <footer className="border-t border-ink-100 py-2 pl-4 pr-10 text-[11px] text-ink-500">You are completing a simulated bank sign-in. Do not enter real banking credentials.</footer>
          {!max && <button type="button" aria-label="Resize window" className="absolute bottom-0 right-0 h-8 w-8 cursor-nwse-resize touch-none text-ink-500"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ...current() }; setDragging(true); }}
            // the window is centred, so it grows on both sides: double the movement to keep the corner under the pointer
            onPointerMove={(e) => { const d = drag.current; if (d) resize(d.w + (e.clientX - d.x) * 2, d.h + (e.clientY - d.y) * 2); }}
            onPointerUp={stop} onPointerCancel={stop}
            onKeyDown={(e) => {
              const step: Record<string, [number, number]> = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] };
              const s = step[e.key];
              if (s) { e.preventDefault(); const c = current(); resize(c.w + s[0], c.h + s[1]); }
            }}>◢</button>}
        </div>
      </div>
    </div>
  );
}
