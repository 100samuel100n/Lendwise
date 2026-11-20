'use client';
import * as React from 'react';
import { api, ApiError } from '@lending/api-client';
import { Button, ErrorAlert, Modal, StatusBadge } from '@lending/ui';
import { Camera, CheckCircle2, RefreshCw, Upload as UpIcon } from 'lucide-react';

/**
 * High-quality in-browser capture for identity documents, photos of pledged assets and the selfie liveness check.
 *  - document: rear camera, framing guide, live sharpness/lighting check, optional auto-capture
 *  - photo:    rear camera, full-resolution still
 *  - selfie:   front camera, guided head-movement sequence recorded as video + a still frame; both are uploaded and kept as evidence
 * Falls back to choosing a file when the camera is unavailable or permission is refused.
 * NOTE: this is capture + evidence. It does not by itself prove the person is live — the recording is kept for review / face comparison.
 */
type Mode = 'document' | 'photo' | 'selfie';
type Doc = { id: string; kind: string };
export interface CaptureProps {
  kind: string; label: string; hint?: string; mode?: Mode; applicationId?: string; existing?: { id: string; status: string } | null; uploadId?: string;
  onDone: (doc: Doc, extra?: { videoDocumentId?: string }) => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const PROMPTS = ['Slowly turn your head to the left', 'Slowly turn your head to the right', 'Smile', 'Blink twice', 'Look up slightly'];
const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

/** Cheap quality measure on a 320px copy of the frame: brightness (0-255) and sharpness (variance of the Laplacian). */
function analyse(v: HTMLVideoElement) {
  const w = 320, h = Math.max(1, Math.round((v.videoHeight / v.videoWidth) * w)); const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); if (!x) return { brightness: 128, sharpness: 999 };
  x.drawImage(v, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; const g = new Float32Array(w * h); let sum = 0;
  for (let i = 0; i < w * h; i++) { g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; sum += g[i]; }
  let m = 0, m2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let xx = 1; xx < w - 1; xx++) { const i = y * w + xx; const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; m += l; m2 += l * l; n++; }
  return { brightness: sum / (w * h), sharpness: m2 / n - (m / n) ** 2 };
}
const verdict = (q: { brightness: number; sharpness: number }) => (q.brightness < 70 ? 'Too dark — move to better light' : q.brightness > 215 ? 'Too bright — reduce glare' : q.sharpness < 45 ? 'Hold steady — image is blurry' : null);
const mimeFor = () => ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));

export function CaptureUpload({ kind, label, hint, mode = 'photo', applicationId, existing, uploadId, onDone }: CaptureProps) {
  const id = uploadId ?? `cap-${kind}`;
  const fileRef = React.useRef<HTMLInputElement>(null); const videoRef = React.useRef<HTMLVideoElement>(null); const streamRef = React.useRef<MediaStream | null>(null);
  const [open, setOpen] = React.useState(false); const [busy, setBusy] = React.useState(false); const [err, setErr] = React.useState<ApiError | null>(null); const [camErr, setCamErr] = React.useState<string | null>(null);
  const [tip, setTip] = React.useState<string | null>(null); const [auto, setAuto] = React.useState(false); // generic documents: manual capture (the identity scanner has real document detection)
  const [shot, setShot] = React.useState<{ blob: Blob; url: string } | null>(null); const [clip, setClip] = React.useState<{ blob: Blob; url: string; type: string } | null>(null);
  const [prompt, setPrompt] = React.useState<string | null>(null); const [recording, setRecording] = React.useState(false);
  const facing = mode === 'selfie' ? 'user' : 'environment';

  const stop = React.useCallback(() => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; }, []);
  const start = React.useCallback(async () => {
    setCamErr(null); stop();
    if (!navigator.mediaDevices?.getUserMedia) return setCamErr('Camera capture needs a secure (https) connection. You can upload a file instead.');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      streamRef.current = s; if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play().catch(() => undefined); }
    } catch (e) { setCamErr((e as DOMException).name === 'NotAllowedError' ? 'Camera access was blocked. Allow it in your browser settings, or upload a file instead.' : 'No usable camera was found. You can upload a file instead.'); }
  }, [facing, stop]);
  React.useEffect(() => { if (open && !shot && !clip) void start(); return () => { if (!open) stop(); }; }, [open, shot, clip, start, stop]);
  React.useEffect(() => () => stop(), [stop]);
  const close = () => { stop(); setOpen(false); setShot(null); setClip(null); setPrompt(null); setRecording(false); setTip(null); };

  const grab = React.useCallback(async (): Promise<Blob | null> => {
    const v = videoRef.current; if (!v || !v.videoWidth) return null;
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d')?.drawImage(v, 0, 0);
    return new Promise((r) => c.toBlob((b) => r(b), 'image/jpeg', 0.95));
  }, []);
  const snap = React.useCallback(async () => { const b = await grab(); if (b) { stop(); setShot({ blob: b, url: URL.createObjectURL(b) }); } }, [grab, stop]);

  // live quality hints (and optional auto-capture for documents)
  React.useEffect(() => {
    if (!open || shot || clip || mode === 'selfie' || camErr) return; let good = 0;
    const t = setInterval(() => { const v = videoRef.current; if (!v || !v.videoWidth) return; const q = analyse(v); const bad = verdict(q); setTip(bad); good = bad ? 0 : good + 1; if (auto && mode === 'document' && good >= 5) { good = 0; void snap(); } }, 400);
    return () => clearInterval(t);
  }, [open, shot, clip, mode, auto, camErr, snap]);

  const recordLiveness = async () => {
    const s = streamRef.current; const mime = mimeFor(); if (!s || !mime || typeof MediaRecorder === 'undefined') return setCamErr('This browser cannot record video. Please use a recent Chrome, Safari or Edge, or upload a file.');
    setErr(null); setRecording(true);
    const chunks: BlobPart[] = []; const rec = new MediaRecorder(s, { mimeType: mime, videoBitsPerSecond: 2_500_000 }); rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((r) => { rec.onstop = () => r(); }); rec.start();
    const steps = ['Look straight at the camera', ...shuffle(PROMPTS).slice(0, 2)]; let still: Blob | null = null;
    for (let i = 0; i < steps.length; i++) { setPrompt(steps[i]); if (i === 0) { await sleep(1400); still = await grab(); await sleep(1400); } else await sleep(2800); }
    setPrompt('Done'); rec.stop(); await stopped; stop(); setRecording(false); setPrompt(null);
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    const FD = (window as any).FaceDetector; // Shape Detection API where available: refuse a still with no face in it
    if (FD && still) { try { const bmp = await createImageBitmap(still); const faces = await new FD({ fastMode: true }).detect(bmp); if (!faces.length) { setErr(new ApiError('NO_FACE', 'We could not see a face in the recording. Please retry with your face centred and well lit.', 422)); await start(); return; } } catch { /* detector unavailable */ } }
    if (still) { setShot({ blob: still, url: URL.createObjectURL(still) }); setClip({ blob, url: URL.createObjectURL(blob), type: mime.split(';')[0] }); }
  };

  const send = async (f: Blob, k: string, name: string) => { const fd = new FormData(); fd.append('file', new File([f], name, { type: f.type })); fd.append('kind', k); if (applicationId) fd.append('applicationId', applicationId); if (existing && k === kind) fd.append('replaces', existing.id); return (await api('/me/documents', { form: fd })) as Doc; };
  const upload = async () => {
    if (!shot) return; setBusy(true); setErr(null);
    try {
      let videoDocumentId: string | undefined;
      if (mode === 'selfie' && clip) videoDocumentId = (await send(clip.blob, 'SELFIE_LIVENESS_VIDEO', `liveness.${clip.type.includes('mp4') ? 'mp4' : 'webm'}`)).id;
      const doc = await send(shot.blob, kind, `${kind.toLowerCase()}.jpg`); onDone(doc, { videoDocumentId }); close();
    } catch (e) { setErr(e as ApiError); } finally { setBusy(false); }
  };
  const pickFile = async (f?: File) => {
    if (!f) return; if (f.size > 15 * 1024 * 1024) return setErr(new ApiError('FILE_TOO_LARGE', 'Files must be under 15 MB', 413));
    setBusy(true); setErr(null); try { onDone(await send(f, kind, f.name)); } catch (e) { setErr(e as ApiError); } finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  return (
    <div className="rounded-2xl border border-dashed border-ink-300 bg-white p-4 transition hover:border-brand-400">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm font-semibold text-ink-900">{label}</p>{hint && <p className="text-xs text-ink-500">{hint}</p>}
          {existing && <p className="mt-1 flex items-center gap-1 text-xs text-ok-700"><CheckCircle2 className="h-3.5 w-3.5" />Captured <StatusBadge status={existing.status} /></p>}</div>
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={() => setOpen(true)}><Camera className="h-4 w-4" />{existing ? 'Retake' : mode === 'selfie' ? 'Start liveness check' : 'Use camera'}</Button>
          {mode !== 'selfie' && <><input ref={fileRef} id={id} type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} /><Button type="button" size="sm" variant="secondary" loading={busy && !open} onClick={() => fileRef.current?.click()}><UpIcon className="h-4 w-4" />Upload file</Button></>}
        </div>
      </div>
      {!open && <div className="mt-2"><ErrorAlert error={err} /></div>}
      <Modal open={open} onClose={close} title={mode === 'selfie' ? 'Selfie liveness check' : mode === 'document' ? 'Capture your document' : 'Take a photo'} size="lg"
        footer={shot ? <><Button variant="secondary" onClick={() => { setShot(null); setClip(null); setErr(null); }}><RefreshCw className="h-4 w-4" />Retake</Button><Button loading={busy} onClick={upload}>Use {mode === 'selfie' ? 'this recording' : 'this photo'}</Button></> : mode === 'selfie' ? <Button disabled={recording || !!camErr} onClick={recordLiveness}>{recording ? 'Recording…' : 'Begin'}</Button> : <Button disabled={!!camErr} onClick={snap}><Camera className="h-4 w-4" />Capture</Button>}>
        <div className="space-y-3"><ErrorAlert error={err} />
          {camErr ? <div className="rounded-xl bg-warn-50 p-4 text-sm text-warn-700">{camErr}</div> : shot ? (
            <div className="space-y-2">{clip ? <video src={clip.url} controls playsInline className="w-full rounded-xl bg-black" /> : <img src={shot.url} alt="Captured preview" className="w-full rounded-xl" />}
              <p className="text-xs text-ink-500">{mode === 'document' ? 'Check that every corner is visible and all text is readable before using this photo.' : mode === 'selfie' ? 'Your face should be clear and well lit throughout the recording.' : 'Check the photo is clear and shows what we asked for.'}</p></div>
          ) : (
            <div className="relative overflow-hidden rounded-xl bg-black">
              <video ref={videoRef} playsInline muted className={`aspect-video w-full object-cover ${mode === 'selfie' ? '-scale-x-100' : ''}`} />
              {mode === 'document' && <div className="pointer-events-none absolute inset-[8%] rounded-xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />}
              {mode === 'selfie' && <div className="pointer-events-none absolute inset-y-[6%] left-1/2 aspect-[3/4] -translate-x-1/2 rounded-[50%] border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]" />}
              {(prompt || tip) && <div className="absolute inset-x-0 bottom-0 bg-black/60 p-3 text-center text-sm font-medium text-white">{prompt ?? tip}</div>}
            </div>)}
          {!shot && !camErr && mode === 'document' && <label className="flex items-center gap-2 text-xs text-ink-600"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />Capture automatically when the image is sharp and well lit</label>}
          {mode === 'selfie' && !shot && !recording && !camErr && <p className="text-xs text-ink-500">Press Begin, then follow the on-screen instructions for about 8 seconds. We keep the recording as part of your identity verification record.</p>}
        </div>
      </Modal>
    </div>
  );
}
