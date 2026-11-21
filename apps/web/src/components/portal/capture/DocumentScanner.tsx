'use client';
import * as React from 'react';
import { api, ApiError } from '@lending/api-client';
import { Button, ErrorAlert, StatusBadge } from '@lending/ui';
import { Camera, CheckCircle2, Loader2, RefreshCw, RotateCw, ScanLine, Zap } from 'lucide-react';
import { detectDocument, guideRect, MESSAGES, MIN_SHARPNESS, sharpness, specFor, type DetectCode, type Detection, type Rect } from '@/lib/capture/documentDetect';
import { useCamera } from '@/lib/capture/useCamera';
import { CaptureUpload } from '@/components/portal/CameraCapture';
import { CaptureCard, ProgressBar, ScannerOverlay, ShutterFlash, Stage, StatusChip } from './ScannerUi';

/**
 * Guided identity-document scanner.
 *  - Detects the document itself (right proportions, size, centred, level, no glare, in focus) and captures only then.
 *  - Cards: front, then a "turn it over" prompt, then back — in one continuous session. Passports: the photo page only.
 *  - Each side is cropped to the document and checked by the customer before anything is uploaded.
 */
type Phase = 'front' | 'confirmFront' | 'flip' | 'back' | 'confirmBack' | 'uploading';
interface Shot { blob: Blob; url: string; auto: boolean }
export interface DocRef { id: string; status: string }
const NEED_GOOD_FRAMES = 6;

const stable = (h: Rect[], AW: number) => {
  if (h.length < NEED_GOOD_FRAMES) return false; const cx = h.map((r) => r.x + r.w / 2), cy = h.map((r) => r.y + r.h / 2), w = h.map((r) => r.w);
  const dev = (a: number[]) => Math.max(...a) - Math.min(...a); return dev(cx) < 0.02 * AW && dev(cy) < 0.02 * AW && dev(w) < 0.03 * AW;
};

export function DocumentScanner({ documentType, applicationId, front, back, onComplete, heading, uploadPrefix = 'up-id' }: { documentType?: string; applicationId?: string; front?: DocRef | null; back?: DocRef | null; onComplete: (r: { front?: { id: string }; back?: { id: string } }) => void; heading?: string; uploadPrefix?: string }) {
  const spec = specFor(documentType); const [open, setOpen] = React.useState(false);
  const complete = !!front && (spec.sides === 1 || !!back);
  return (
    <div>
      <CaptureCard icon={<ScanLine className="h-6 w-6" />} done={complete}
        title={heading ?? `Scan your ${documentType ? spec.label : 'identity document'}`}
        description={documentType ? `Guided capture: ${spec.sides === 2 ? 'front, then back' : 'the photo page'}. The photo is taken automatically once your document is sharp, flat and centred.` : 'Choose the document type first, then start the scan.'}
        doneLabel={<>{front && <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />{spec.sides === 2 ? 'Front' : 'Photo page'} captured <StatusBadge status={front.status} /></span>}{spec.sides === 2 && back && <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Back captured</span>}</>}
        action={<Button disabled={!documentType} onClick={() => setOpen(true)} variant={complete ? 'secondary' : 'primary'}><Camera className="h-4 w-4" />{front ? 'Scan again' : 'Start scan'}</Button>}>
        <details className="mt-4 border-t border-ink-100 pt-3 text-sm"><summary className="cursor-pointer text-xs font-medium text-ink-500 hover:text-ink-800">Camera not working? Upload photos instead</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2"><CaptureUpload uploadId={`${uploadPrefix}-front`} kind="GOVERNMENT_ID_FRONT" mode="photo" label={spec.sides === 2 ? 'Front' : 'Photo page'} applicationId={applicationId} existing={front} onDone={(d) => onComplete({ front: d })} />
            {spec.sides === 2 && <CaptureUpload uploadId={`${uploadPrefix}-back`} kind="GOVERNMENT_ID_BACK" mode="photo" label="Back" applicationId={applicationId} existing={back} onDone={(d) => onComplete({ back: d })} />}</div></details>
      </CaptureCard>
      {open && documentType && <ScannerSession documentType={documentType} applicationId={applicationId} front={front} back={back} onClose={() => setOpen(false)} onComplete={(r) => { onComplete(r); setOpen(false); }} />}
    </div>
  );
}

function ScannerSession({ documentType, applicationId, front, back, onClose, onComplete }: { documentType: string; applicationId?: string; front?: DocRef | null; back?: DocRef | null; onClose: () => void; onComplete: (r: { front?: { id: string }; back?: { id: string } }) => void }) {
  const spec = specFor(documentType); const [phase, setPhase] = React.useState<Phase>('front'); const phaseRef = React.useRef<Phase>('front'); const go = (p: Phase) => { phaseRef.current = p; setPhase(p); };
  const cam = useCamera(phase !== 'uploading', 'environment');
  const [live, setLive] = React.useState<{ det: Detection; code: DetectCode | 'BLUR'; k: number } | null>(null); const [progress, setProgress] = React.useState(0);
  const [frontShot, setFrontShot] = React.useState<Shot | null>(null); const [backShot, setBackShot] = React.useState<Shot | null>(null);
  const [flash, setFlash] = React.useState(false); const [manual, setManual] = React.useState(false); const [err, setErr] = React.useState<ApiError | null>(null);
  const goodRef = React.useRef(0); const histRef = React.useRef<Rect[]>([]);
  const scanning = cam.ready && (phase === 'front' || phase === 'back'); const side = phase === 'back' || phase === 'confirmBack' ? 'back' : 'front';

  const takeShot = React.useCallback(async (rect: Rect | null, k: number) => {
    const v = cam.getVideo(); if (!v || !v.videoWidth) return; const W = v.videoWidth, H = v.videoHeight; let sx = 0, sy = 0, sw = W, sh = H;
    if (rect) { const px = rect.w * k * 0.04, py = rect.h * k * 0.04; sx = Math.max(0, rect.x * k - px); sy = Math.max(0, rect.y * k - py); sw = Math.min(W - sx, rect.w * k + 2 * px); sh = Math.min(H - sy, rect.h * k + 2 * py); }
    const c = document.createElement('canvas'); c.width = Math.round(sw); c.height = Math.round(sh); c.getContext('2d')!.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95)); if (!blob) return;
    navigator.vibrate?.(35); setFlash(true); setTimeout(() => setFlash(false), 180);
    const shot = { blob, url: URL.createObjectURL(blob), auto: !!rect };
    if (phaseRef.current === 'front') { setFrontShot(shot); go('confirmFront'); } else { setBackShot(shot); go('confirmBack'); }
  }, [cam.getVideo]);

  React.useEffect(() => {
    if (!scanning) return; let stopped = false; let timer: ReturnType<typeof setTimeout>; setManual(false); goodRef.current = 0; histRef.current = []; setProgress(0);
    const small = document.createElement('canvas'), crop = document.createElement('canvas'); const sctx = small.getContext('2d', { willReadFrequently: true })!, cctx = crop.getContext('2d', { willReadFrequently: true })!;
    const tick = () => {
      if (stopped) return; const v = cam.getVideo();
      if (!v || !v.videoWidth || v.readyState < 2) { timer = setTimeout(tick, 120); return; }
      const AW = 320, AH = Math.max(60, Math.round((AW * v.videoHeight) / v.videoWidth)); small.width = AW; small.height = AH; sctx.drawImage(v, 0, 0, AW, AH);
      const det = detectDocument(sctx.getImageData(0, 0, AW, AH), spec); let code: DetectCode | 'BLUR' = det.code; const k = v.videoWidth / AW;
      if (code === 'GEOMETRY_OK' && det.rect) { // focus is judged on a 640px crop of the document itself
        const r = det.rect; const cw = 640, ch = Math.max(40, Math.round((cw * r.h) / r.w)); crop.width = cw; crop.height = ch; cctx.drawImage(v, r.x * k, r.y * k, r.w * k, r.h * k, 0, 0, cw, ch);
        if (sharpness(cctx.getImageData(0, 0, cw, ch)) < MIN_SHARPNESS) code = 'BLUR';
      }
      setLive({ det, code, k });
      if (code === 'GEOMETRY_OK' && det.rect) {
        goodRef.current++; histRef.current.push(det.rect); if (histRef.current.length > NEED_GOOD_FRAMES) histRef.current.shift(); setProgress(Math.min(1, goodRef.current / NEED_GOOD_FRAMES));
        if (goodRef.current >= NEED_GOOD_FRAMES && stable(histRef.current, AW)) { stopped = true; void takeShot(det.rect, k); return; }
      } else { goodRef.current = 0; histRef.current = []; setProgress(0); }
      timer = setTimeout(tick, 60);
    };
    tick(); const m = setTimeout(() => setManual(true), 8000);
    return () => { stopped = true; clearTimeout(timer); clearTimeout(m); };
  }, [scanning, spec, takeShot, cam.getVideo]);

  // after the front of a card: show "turn it over", then move on by itself
  React.useEffect(() => { if (phase !== 'flip') return; const t = setTimeout(() => go('back'), 3600); return () => clearTimeout(t); }, [phase]);

  const upload = async () => {
    go('uploading'); setErr(null);
    const send = async (s: Shot, kind: string, existing?: DocRef | null) => { const fd = new FormData(); fd.append('file', new File([s.blob], `${kind.toLowerCase()}.jpg`, { type: 'image/jpeg' })); fd.append('kind', kind); if (applicationId) fd.append('applicationId', applicationId); if (existing) fd.append('replaces', existing.id); return (await api('/me/documents', { form: fd })) as { id: string }; };
    try {
      const f = frontShot ? await send(frontShot, 'GOVERNMENT_ID_FRONT', front) : undefined; const b = spec.sides === 2 && backShot ? await send(backShot, 'GOVERNMENT_ID_BACK', back) : undefined;
      onComplete({ front: f, back: b });
    } catch (e) { setErr(e as ApiError); go(spec.sides === 2 ? 'confirmBack' : 'confirmFront'); }
  };

  const G = guideRect(cam.size.w, cam.size.h, spec.ratio); const code = live?.code; const ok = code === 'GEOMETRY_OK'; const bad = !!code && code !== 'NO_DOC' && !ok;
  const colour = ok ? '#34d399' : bad ? '#fbbf24' : 'rgba(255,255,255,0.9)'; const bl = Math.min(G.w, G.h) * 0.14, sw = Math.max(3, cam.size.w * 0.005);
  const msg = !cam.ready ? 'Starting camera…' : code === 'BLUR' ? 'Hold steady — focusing…' : code ? MESSAGES[code](spec.label, live!.det) : MESSAGES.NO_DOC(spec.label);
  const title = phase === 'flip' ? 'Now the back' : side === 'front' ? `Front of your ${spec.label}` : `Back of your ${spec.label}`;
  const steps = spec.sides === 2 ? [{ label: 'Front', state: (side === 'front' && phase !== 'flip' ? 'current' : 'done') as 'current' | 'done' }, { label: 'Back', state: (phase === 'back' || phase === 'confirmBack' || phase === 'uploading' ? 'current' : 'todo') as 'current' | 'todo' }] : undefined;
  const shot = side === 'front' ? frontShot : backShot;

  return (
    <ScannerOverlay eyebrow="Document check" title={title} subtitle={phase === 'flip' ? undefined : 'Place it on a flat, dark surface in good light. We capture it automatically when it is sharp.'} onClose={onClose} steps={steps}
      footer={(phase === 'front' || phase === 'back') ? <><div className="flex items-center gap-2">{cam.torch.supported && <button type="button" onClick={() => cam.setTorch(!cam.torch.on)} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium ring-1 ring-inset transition ${cam.torch.on ? 'bg-amber-400 text-ink-900 ring-amber-300' : 'bg-white/10 text-white ring-white/20 hover:bg-white/20'}`}><Zap className="h-4 w-4" />Light</button>}</div>
        {manual && <button type="button" onClick={() => takeShot(live?.det.rect ?? null, live?.k ?? 1)} className="rounded-full bg-white/[0.08] px-4 py-2 text-sm font-medium text-white ring-1 ring-inset ring-white/25 backdrop-blur hover:bg-white/20">Having trouble? Capture now</button>}</> : undefined}>
      <ErrorAlert error={err} />
      {cam.error ? <div className="max-w-md rounded-2xl bg-white/10 p-6 text-center text-sm">{cam.error}<div className="mt-4"><Button variant="secondary" onClick={onClose}>Close</Button></div></div>
        : (phase === 'front' || phase === 'back') ? (
          <Stage size={cam.size}>
            <video ref={cam.videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
            <svg viewBox={`0 0 ${cam.size.w} ${cam.size.h}`} className="absolute inset-0 h-full w-full" aria-hidden>
              <path fillRule="evenodd" fill="rgba(0,0,0,0.5)" d={`M0 0H${cam.size.w}V${cam.size.h}H0Z M${G.x + 18} ${G.y}H${G.x + G.w - 18}Q${G.x + G.w} ${G.y} ${G.x + G.w} ${G.y + 18}V${G.y + G.h - 18}Q${G.x + G.w} ${G.y + G.h} ${G.x + G.w - 18} ${G.y + G.h}H${G.x + 18}Q${G.x} ${G.y + G.h} ${G.x} ${G.y + G.h - 18}V${G.y + 18}Q${G.x} ${G.y} ${G.x + 18} ${G.y}Z`} />
              {[[G.x, G.y, 1, 1], [G.x + G.w, G.y, -1, 1], [G.x + G.w, G.y + G.h, -1, -1], [G.x, G.y + G.h, 1, -1]].map(([x, y, dx, dy], i) => <path key={i} d={`M${x} ${y + dy * bl}V${y}H${x + dx * bl}`} fill="none" stroke={colour} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'stroke .2s' }} />)}
              {live?.det.quad && code !== 'NO_DOC' && <polygon points={live.det.quad.map((p) => `${p.x * live.k},${p.y * live.k}`).join(' ')} fill={ok ? 'rgba(52,211,153,0.14)' : 'rgba(251,191,36,0.08)'} stroke={colour} strokeWidth={sw * 0.6} strokeDasharray={ok ? undefined : `${sw * 2} ${sw * 2}`} />}
              {(!code || code === 'NO_DOC') && cam.ready && <rect x={G.x + 8} y={G.y} width={G.w - 16} height={sw * 1.2} rx={sw} fill="rgba(255,255,255,0.7)"><animate attributeName="y" values={`${G.y};${G.y + G.h - sw};${G.y}`} dur="2.6s" repeatCount="indefinite" /></rect>}
            </svg>
            <StatusChip tone={ok ? 'ok' : bad ? 'warn' : 'info'}>{msg}</StatusChip><ProgressBar value={progress} /><ShutterFlash on={flash} />
          </Stage>)
        : phase === 'flip' ? (
          <div className="flex flex-col items-center gap-6 py-6 text-center">
            <div className="flip-scene"><div className="flip-card relative h-40 w-64"><div className="absolute inset-0 overflow-hidden rounded-2xl bg-white shadow-premium backface-hidden">{frontShot && <img src={frontShot.url} alt="Front captured" className="h-full w-full object-cover" />}</div>
              <div className="absolute inset-0 rotate-y-180 overflow-hidden rounded-2xl bg-gradient-to-br from-ink-700 to-ink-900 shadow-premium backface-hidden ring-1 ring-white/20"><div className="mt-6 h-9 bg-black/70" /><div className="mx-4 mt-5 space-y-2"><div className="h-2 w-3/4 rounded bg-white/25" /><div className="h-2 w-1/2 rounded bg-white/25" /><div className="h-2 w-2/3 rounded bg-white/25" /></div></div></div></div>
            <div><p className="flex items-center justify-center gap-2 font-display text-2xl font-semibold"><RotateCw className="h-5 w-5 text-emerald-300" />Turn your {spec.label} over</p><p className="mt-1 text-sm text-ink-300">Front captured ✓ — now show us the back. Keep it flat and inside the frame.</p></div>
            <Button onClick={() => go('back')}>I’m ready</Button></div>)
        : phase === 'uploading' ? <div className="flex flex-col items-center gap-4 rounded-3xl bg-white/[0.05] px-10 py-12 text-center ring-1 ring-inset ring-white/10 backdrop-blur"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-400/15 ring-1 ring-inset ring-emerald-300/30"><Loader2 className="h-7 w-7 animate-spin text-emerald-300" /></span><div><p className="font-display text-xl font-semibold">Securely uploading your document</p><p className="mt-1 text-sm text-ink-300">It is virus-checked and encrypted before it is stored.</p></div></div>
        : (
          <div className="flex w-full flex-col items-center gap-4">
            <Stage size={shot ? { w: 16, h: 10 } : cam.size}><img src={shot?.url} alt={`Captured ${side}`} className="absolute inset-0 h-full w-full object-contain" /></Stage>
            <p className="max-w-md text-center text-sm text-ink-200">{shot && !shot.auto ? 'Captured manually — make sure the whole document is visible.' : 'Check that all four corners are visible, the text is readable and there is no glare.'}</p>
            <div className="flex gap-3"><Button variant="secondary" onClick={() => { setErr(null); go(side === 'front' ? 'front' : 'back'); }}><RefreshCw className="h-4 w-4" />Retake</Button>
              <Button onClick={() => (side === 'front' ? (spec.sides === 2 ? go('flip') : upload()) : upload())}><CheckCircle2 className="h-4 w-4" />{side === 'front' && spec.sides === 2 ? 'Looks good — capture the back' : 'Looks good — upload'}</Button></div>
          </div>)}
    </ScannerOverlay>
  );
}