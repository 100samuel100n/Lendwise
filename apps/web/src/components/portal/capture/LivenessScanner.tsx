'use client';
import * as React from 'react';
import { api, ApiError } from '@lending/api-client';
import { Button, ErrorAlert, StatusBadge } from '@lending/ui';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, Loader2, RefreshCw, ScanFace, ShieldCheck, Smile, Sun, User } from 'lucide-react';
import { blendMap, CHALLENGE_TEXT, ChallengeTracker, faceQuality, isNeutral, MetricSmoother, metricsFromFace, pickChallenges, QUALITY_TEXT, type Challenge } from '@/lib/capture/liveness';
import { useCamera } from '@/lib/capture/useCamera';
import { CaptureCard, ScannerOverlay, ShutterFlash, Stage, StatusChip } from './ScannerUi';

/**
 * Active facial check. Random head-turn / blink / smile challenges are verified live on the device from facial landmarks (MediaPipe Face Landmarker).
 * Every challenge must be passed — there is no timed fallback and nothing can be skipped.
 *
 * What is stored (the customer is never shown it back):
 *   1. screenshots from every stage (aligned face, each completed challenge, final) — kind SELFIE_LIVENESS
 *   2. the full recording                                                           — kind SELFIE_LIVENESS_VIDEO
 *
 * Speed: the detection loop is driven by video frames, runs from refs (no React re-render per frame) and the camera runs at 720p.
 */
interface DocRef { id: string; status: string }
export interface LivenessResult { videoDocumentId?: string; frameDocumentIds?: string[] }
type Phase = 'intro' | 'loading' | 'align' | 'challenge' | 'saving' | 'done' | 'failed';
type Step = 'centre' | 'act' | 'final';
const ICON: Record<Challenge, React.ComponentType<{ className?: string }>> = { TURN_LEFT: ArrowLeft, TURN_RIGHT: ArrowRight, BLINK: Eye, SMILE: Smile };
const FRAME_NAME: Record<string, string> = { aligned: 'aligned', final: 'final', TURN_LEFT: 'turn-left', TURN_RIGHT: 'turn-right', BLINK: 'blink', SMILE: 'smile' };
const CHALLENGE_TIMEOUT_MS = 10000; const CENTRE_TIMEOUT_MS = 6000; const FACE_LOST_MS = 1800; const ALIGN_FRAMES = 10; const FRAME_MAX_W = 960;

let landmarkerPromise: Promise<any> | null = null;
function loadLandmarker(): Promise<any> {
  landmarkerPromise ??= (async () => {
    const vision: any = await import('@mediapipe/tasks-vision');
    const fileset = await vision.FilesetResolver.forVisionTasks('/mediapipe/wasm');
    const make = (delegate: 'GPU' | 'CPU') => vision.FaceLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: '/mediapipe/face_landmarker.task', delegate }, runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true });
    try { return await make('GPU'); } catch { return await make('CPU'); }
  })().catch((e) => { landmarkerPromise = null; throw e; });
  return landmarkerPromise;
}
/** Start loading the face model early (e.g. as soon as the customer consents) so "Start" is instant. */
export function preloadLiveness() { void loadLandmarker().catch(() => undefined); }

const mimeFor = () => ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));

export function LivenessScanner({ applicationId, existing, onComplete, consented = true }: { applicationId?: string; existing?: DocRef | null; onComplete: (doc: { id: string }, extra: LivenessResult) => void; consented?: boolean }) {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => { if (consented) preloadLiveness(); }, [consented]);
  return (
    <div>
      <CaptureCard icon={<ScanFace className="h-6 w-6" />} done={!!existing} tone={consented ? 'brand' : 'locked'}
        title="Facial check"
        description={consented ? 'A short guided check (about 15 seconds) that confirms it is really you. You will turn your head and make a simple expression. It is recorded and stored securely as part of your verification.' : 'Give your consent above to unlock the facial check. It is required to continue and cannot be skipped.'}
        doneLabel={<span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Completed <StatusBadge status={existing?.status} /></span>}
        action={<Button disabled={!consented} onClick={() => setOpen(true)} variant={existing ? 'secondary' : 'primary'}><ScanFace className="h-4 w-4" />{existing ? 'Redo check' : 'Start check'}</Button>} />
      {open && consented && <LivenessSession applicationId={applicationId} existing={existing} onClose={() => setOpen(false)} onComplete={(d, x) => { onComplete(d, x); setOpen(false); }} />}
    </div>
  );
}

function LivenessSession({ applicationId, existing, onClose, onComplete }: { applicationId?: string; existing?: DocRef | null; onClose: () => void; onComplete: (doc: { id: string }, extra: LivenessResult) => void }) {
  const [phase, setPhase] = React.useState<Phase>('intro'); const phaseRef = React.useRef<Phase>('intro');
  const go = React.useCallback((p: Phase) => { phaseRef.current = p; setPhase(p); }, []);
  const cam = useCamera(phase === 'loading' || phase === 'align' || phase === 'challenge', 'user', { width: 1280, height: 720 });
  const lmRef = React.useRef<any>(null); const [modelReady, setModelReady] = React.useState(false);
  const [challenges, setChallenges] = React.useState<Challenge[]>(() => pickChallenges()); const chRef = React.useRef(challenges); chRef.current = challenges;
  const [idx, setIdx] = React.useState(0); const [step, setStepUi] = React.useState<Step>('centre');
  const [hint, setHintState] = React.useState<{ text: string; tone: 'ok' | 'warn' | 'info' }>({ text: '', tone: 'info' }); const hintRef = React.useRef('');
  const [passed, setPassed] = React.useState(false); const [flash, setFlash] = React.useState(false);
  const [failMsg, setFailMsg] = React.useState(''); const [failKind, setFailKind] = React.useState<'check' | 'upload' | 'model'>('check'); const [err, setErr] = React.useState<ApiError | null>(null);
  const [saved, setSaved] = React.useState({ done: 0, total: 0 });

  const recRef = React.useRef<MediaRecorder | null>(null); const chunksRef = React.useRef<BlobPart[]>([]); const videoBlobRef = React.useRef<Blob | null>(null);
  const framesRef = React.useRef<{ label: string; blob: Promise<Blob | null> }[]>([]);
  const uploadedRef = React.useRef<{ video?: string; frames: Record<string, string> }>({ frames: {} });
  const smoother = React.useRef(new MetricSmoother()); const attemptsRef = React.useRef(0);
  const run = React.useRef({ step: 'centre' as Step, idx: 0, ok: 0, neutral: 0, lost: 0, t0: 0, tracker: null as ChallengeTracker | null });
  const ringRef = React.useRef<SVGEllipseElement | null>(null); const barRef = React.useRef<HTMLDivElement | null>(null); const geom = React.useRef({ C: 1 });
  const doneTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showHint = (text: string, tone: 'ok' | 'warn' | 'info') => { const k = tone + text; if (hintRef.current === k) return; hintRef.current = k; setHintState({ text, tone }); };
  const setRing = (p: number) => { if (ringRef.current) ringRef.current.style.strokeDasharray = `${geom.current.C * Math.max(0, Math.min(1, p))} ${geom.current.C}`; };
  const setStep = (s: Step) => { run.current.step = s; setStepUi(s); };

  // ---- model + camera readiness
  React.useEffect(() => { loadLandmarker().then((l) => { lmRef.current = l; setModelReady(true); }).catch(() => undefined); }, []);
  const begin = async () => {
    go('loading');
    try { lmRef.current = await loadLandmarker(); setModelReady(true); }
    catch { setFailKind('model'); setFailMsg('Your browser could not start the facial check. Please update your browser (a recent Chrome or Safari works best) or try another device.'); go('failed'); }
  };
  React.useEffect(() => { if (phase === 'loading' && cam.ready && modelReady) { run.current.ok = 0; go('align'); } }, [phase, cam.ready, modelReady, go]);

  // ---- capture helpers
  const captureFrame = (key: string) => {
    const v = cam.getVideo(); if (!v || !v.videoWidth) return;
    const sc = Math.min(1, FRAME_MAX_W / v.videoWidth); const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * sc); c.height = Math.round(v.videoHeight * sc);
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height); // raw (un-mirrored) camera image — exactly what a reviewer needs
    framesRef.current.push({ label: key, blob: new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.88)) });
  };
  const startRecording = () => {
    const s = cam.streamRef.current; const mime = mimeFor(); chunksRef.current = []; if (!s || !mime) return;
    try { const rec = new MediaRecorder(s, { mimeType: mime, videoBitsPerSecond: 1_800_000 }); rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data); rec.start(1000); recRef.current = rec; } catch { recRef.current = null; }
  };
  const stopRecording = () => new Promise<Blob | null>((resolve) => {
    const rec = recRef.current; recRef.current = null; if (!rec || rec.state === 'inactive') return resolve(null);
    rec.onstop = () => resolve(chunksRef.current.length ? new Blob(chunksRef.current, { type: (rec.mimeType || 'video/webm').split(';')[0] }) : null); try { rec.stop(); } catch { resolve(null); }
  });

  // ---- outcomes
  const fail = async (msg: string) => { run.current.step = 'idle' as Step; await stopRecording(); attemptsRef.current++; setFailKind('check'); setFailMsg(msg); go('failed'); };
  const upload = async () => {
    setErr(null); go('saving');
    try {
      const frames = (await Promise.all(framesRef.current.map(async (f) => ({ label: f.label, blob: await f.blob })))).filter((f): f is { label: string; blob: Blob } => !!f.blob);
      const video = videoBlobRef.current; const primary = frames.find((f) => f.label === 'aligned') ?? frames[0];
      if (!video || !primary) { setFailKind('check'); setFailMsg('The recording did not save. Please try again.'); go('failed'); return; }
      const up = uploadedRef.current; const total = frames.length + 1; let done = Object.keys(up.frames).length + (up.video ? 1 : 0); setSaved({ done, total });
      const send = async (b: Blob, kind: string, name: string, replace?: DocRef | null) => { const fd = new FormData(); fd.append('file', new File([b], name, { type: b.type })); fd.append('kind', kind); if (applicationId) fd.append('applicationId', applicationId); if (replace) fd.append('replaces', replace.id); const r = (await api('/me/documents', { form: fd })) as { id: string }; setSaved({ done: ++done, total }); return r.id; };
      const tasks: Promise<unknown>[] = [];
      if (!up.video) tasks.push(send(video, 'SELFIE_LIVENESS_VIDEO', `liveness.${video.type.includes('mp4') ? 'mp4' : 'webm'}`).then((id) => { up.video = id; }));
      frames.forEach((f, i) => { if (!up.frames[f.label]) tasks.push(send(f.blob, 'SELFIE_LIVENESS', `${String(i + 1).padStart(2, '0')}-${FRAME_NAME[f.label] ?? f.label}.jpg`, f.label === primary.label ? existing : null).then((id) => { up.frames[f.label] = id; })); });
      await Promise.all(tasks);
      const frameIds = frames.map((f) => up.frames[f.label]).filter(Boolean);
      go('done'); navigator.vibrate?.([30, 40, 30]);
      doneTimer.current = setTimeout(() => onComplete({ id: up.frames[primary.label] }, { videoDocumentId: up.video, frameDocumentIds: frameIds }), 1300);
    } catch (e) { setErr(e as ApiError); setFailKind('upload'); setFailMsg(''); go('failed'); }
  };
  const finish = async () => {
    videoBlobRef.current = await stopRecording(); setFlash(true); setTimeout(() => setFlash(false), 180); await upload();
  };
  const startChallenges = () => {
    captureFrame('aligned'); startRecording(); const r = run.current; r.idx = 0; r.neutral = 0; r.lost = 0; r.t0 = performance.now(); setIdx(0); setStep('centre'); go('challenge');
  };

  /** One call per analysed video frame. Everything here reads refs, so a frame never forces a React re-render unless something visible changed. */
  const onFrame = (m: ReturnType<typeof metricsFromFace>, q: ReturnType<typeof faceQuality>) => {
    const r = run.current; const now = performance.now();
    if (phaseRef.current === 'align') {
      if (q === 'OK') { r.ok++; showHint('Perfect — hold still', 'ok'); } else { r.ok = 0; showHint(QUALITY_TEXT[q], 'warn'); }
      if (barRef.current) barRef.current.style.width = `${Math.min(100, (r.ok / ALIGN_FRAMES) * 100)}%`;
      if (r.ok >= ALIGN_FRAMES) { r.ok = 0; startChallenges(); }
      return;
    }
    if (phaseRef.current !== 'challenge' || (r.step as string) === 'idle') return;
    if (q === 'NO_FACE' || q === 'MULTIPLE') {
      showHint(QUALITY_TEXT[q], 'warn'); if (!r.lost) r.lost = now;
      if (now - r.lost > FACE_LOST_MS) void fail(q === 'MULTIPLE' ? 'More than one face was in view. Please do the check alone.' : 'We lost sight of your face. Keep it in view and try again.');
      return;
    }
    r.lost = 0; if (!m) return;
    if (r.step === 'centre' || r.step === 'final') {
      r.neutral = isNeutral(m) ? r.neutral + 1 : 0;
      showHint(r.step === 'final' ? 'Great — look at the camera' : 'Look straight at the camera', 'info');
      if (r.neutral >= 2 || (r.step === 'final' && now - r.t0 > 1500)) {
        r.neutral = 0;
        if (r.step === 'final') { captureFrame('final'); r.step = 'idle' as Step; void finish(); return; }
        r.step = 'act'; r.t0 = now; r.tracker = new ChallengeTracker(chRef.current[r.idx]); setStepUi('act'); setRing(0); showHint(CHALLENGE_TEXT[chRef.current[r.idx]], 'ok');
      } else if (r.step === 'centre' && now - r.t0 > CENTRE_TIMEOUT_MS) void fail('Please look straight at the camera between the movements, then try again.');
      return;
    }
    if (r.step === 'act' && r.tracker) {
      r.tracker.feed(m); setRing(r.tracker.progress);
      if (r.tracker.done) {
        const c = chRef.current[r.idx]; captureFrame(c); setPassed(true); setTimeout(() => setPassed(false), 450); navigator.vibrate?.(25);
        r.idx++; r.neutral = 0; r.t0 = now;
        if (r.idx >= chRef.current.length) { r.step = 'final'; setStepUi('final'); setIdx(r.idx); } else { r.step = 'centre'; setStepUi('centre'); setIdx(r.idx); }
        setTimeout(() => setRing(0), 250);
      } else if (now - r.t0 > CHALLENGE_TIMEOUT_MS) void fail(`We didn’t see “${CHALLENGE_TEXT[chRef.current[r.idx]]}”. Please try again and move a little more clearly.`);
    }
  };
  const frameFn = React.useRef(onFrame); frameFn.current = onFrame;

  // ---- detection loop: video-frame driven, restarted only when the camera/phase group changes (never per frame)
  const scanning = phase === 'align' || phase === 'challenge';
  React.useEffect(() => {
    if (!scanning || !cam.ready || !lmRef.current) return;
    const v = cam.getVideo(); if (!v) return; const lm = lmRef.current; let stop = false; let last = 0; let handle: number | undefined;
    const tick = () => {
      if (stop) return;
      if (v.readyState >= 2 && v.videoWidth) {
        let ts = performance.now(); if (ts <= last) ts = last + 1; last = ts; let res: any = null;
        try { res = lm.detectForVideo(v, ts); } catch { res = null; }
        const faces = res?.faceLandmarks?.length ?? 0;
        const raw = faces ? metricsFromFace(res.faceLandmarks[0], blendMap(res.faceBlendshapes?.[0]?.categories)) : null;
        const m = raw ? smoother.current.push(raw) : (smoother.current.reset(), null);
        frameFn.current(m, faceQuality(m, faces));
      }
      next();
    };
    const next = () => { if (stop) return; if ('requestVideoFrameCallback' in v) handle = (v as any).requestVideoFrameCallback(tick); else handle = requestAnimationFrame(tick); };
    next();
    return () => { stop = true; if (handle !== undefined) { if ('cancelVideoFrameCallback' in v) (v as any).cancelVideoFrameCallback(handle); else cancelAnimationFrame(handle); } };
  }, [scanning, cam.ready, cam.getVideo]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => () => { void stopRecording(); if (doneTimer.current) clearTimeout(doneTimer.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const startOver = () => {
    setChallenges(pickChallenges()); setIdx(0); setStepUi('centre'); setErr(null); framesRef.current = []; videoBlobRef.current = null; uploadedRef.current = { frames: {} };
    smoother.current.reset(); Object.assign(run.current, { step: 'centre', idx: 0, ok: 0, neutral: 0, lost: 0, tracker: null }); hintRef.current = ''; setRing(0); go('loading');
  };

  const { w, h } = cam.size; const rx = Math.min(w * 0.3, h * 0.3 * 0.78), ry = rx / 0.78; const C = 2 * Math.PI * ((rx + ry) / 2); geom.current.C = C;
  const cur = phase === 'challenge' ? challenges[Math.min(idx, challenges.length - 1)] : null; const CurIcon = cur ? ICON[cur] : User;
  const lastStep = phase === 'challenge' && step === 'final';
  const steps = challenges.map((c, i) => ({ label: `${i + 1}`, state: (phase === 'saving' || phase === 'done' || (phase === 'challenge' && i < idx) ? 'done' : phase === 'challenge' && i === idx ? 'current' : 'todo') as 'current' | 'done' | 'todo' }));
  const card = 'rounded-3xl bg-white/[0.06] ring-1 ring-inset ring-white/15 backdrop-blur-xl';

  return (
    <ScannerOverlay eyebrow="Facial check" title="Let’s confirm it’s you" subtitle={phase === 'intro' ? 'It takes about 15 seconds. The session is recorded and stored securely with your verification.' : undefined} onClose={onClose} steps={phase === 'challenge' || phase === 'saving' || phase === 'done' ? steps : undefined}>
      {phase === 'intro' ? (
        <div className={`w-full max-w-lg p-7 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] ${card}`}>
          <p className="font-display text-2xl font-semibold">Before you start</p><p className="mt-1 text-sm text-ink-300">Four quick things for a smooth check.</p>
          <ul className="mt-4 space-y-3 text-sm text-ink-100">{[[Sun, 'Face a light source — avoid strong light behind you'], [User, 'Remove sunglasses, hats and masks; keep your face fully in view'], [ScanFace, 'Do it alone, with your face centred in the oval'], [Eye, 'Follow 2–3 quick instructions, like turning your head or blinking']].map(([I, t]: any) => <li key={t} className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-400/30 to-brand-700/30 ring-1 ring-inset ring-white/15"><I className="h-4 w-4 text-brand-100" /></span><span className="pt-1">{t}</span></li>)}</ul>
          <Button size="lg" className="mt-7 w-full" onClick={begin}>I’m ready — start</Button></div>
      ) : phase === 'failed' ? (
        <div className={`max-w-md p-7 text-center ${card}`}>
          {failKind === 'upload' ? <>
            <p className="font-display text-2xl font-semibold">Check passed — saving failed</p><p className="mt-2 text-sm text-ink-200">Your check is complete, but we couldn’t store it. Your connection may have dropped. Nothing needs to be redone.</p>
            <div className="mt-3 text-left"><ErrorAlert error={err} /></div>
            <div className="mt-5 flex justify-center gap-3"><Button variant="secondary" onClick={onClose}>Close</Button><Button onClick={upload}><RefreshCw className="h-4 w-4" />Try saving again</Button></div></> : <>
            <p className="font-display text-2xl font-semibold">{failKind === 'model' ? 'We can’t run the check here' : 'Let’s try that again'}</p><p className="mt-2 text-sm text-ink-200">{failMsg}</p>
            {attemptsRef.current >= 3 && <p className="mt-2 text-xs text-amber-300">Still having trouble? Try better lighting, or contact support from Messages.</p>}
            <div className="mt-5 flex justify-center gap-3"><Button variant="secondary" onClick={onClose}>Close</Button>{failKind === 'model' ? <Button onClick={begin}><RefreshCw className="h-4 w-4" />Try again</Button> : <Button onClick={startOver}><RefreshCw className="h-4 w-4" />Try again</Button>}</div></>}
        </div>
      ) : phase === 'saving' ? (
        <div className={`flex flex-col items-center gap-4 px-10 py-12 text-center ${card}`}><span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-400/15 ring-1 ring-inset ring-emerald-300/30"><Loader2 className="h-7 w-7 animate-spin text-emerald-300" /></span>
          <div><p className="font-display text-xl font-semibold">Securing your verification</p><p className="mt-1 text-sm text-ink-300">Encrypting and storing your check{saved.total ? ` · ${Math.min(saved.done, saved.total)}/${saved.total}` : ''}</p></div></div>
      ) : phase === 'done' ? (
        <div className={`flex flex-col items-center gap-4 px-10 py-12 text-center ${card}`}><span className="grid h-16 w-16 animate-[pulse_1.2s_ease-out_1] place-items-center rounded-full bg-emerald-400 shadow-[0_0_0_10px_rgba(52,211,153,0.15)]"><Check className="h-9 w-9 text-ink-900" strokeWidth={3} /></span>
          <div><p className="font-display text-2xl font-semibold">Facial check complete</p><p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-ink-300"><ShieldCheck className="h-4 w-4" />Stored securely with your verification</p></div></div>
      ) : cam.error ? <div className="max-w-md rounded-2xl bg-white/10 p-6 text-center text-sm">{cam.error}<div className="mt-4"><Button variant="secondary" onClick={onClose}>Close</Button></div></div>
      : (
        <Stage size={cam.size}>
          <video ref={cam.videoRef} playsInline muted className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
          <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full" aria-hidden>
            <path fillRule="evenodd" fill="rgba(0,0,0,0.55)" d={`M0 0H${w}V${h}H0Z M${w / 2 - rx} ${h / 2}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`} />
            <ellipse cx={w / 2} cy={h / 2} rx={rx} ry={ry} fill="none" stroke={passed || phase === 'challenge' || hint.tone === 'ok' ? '#34d399' : 'rgba(255,255,255,0.85)'} strokeWidth={Math.max(3, w * 0.005)} style={{ transition: 'stroke .15s' }} />
            <ellipse ref={ringRef} cx={w / 2} cy={h / 2} rx={rx + w * 0.012} ry={ry + w * 0.012} fill="none" stroke="#ffffff" strokeWidth={Math.max(4, w * 0.007)} strokeLinecap="round" strokeDasharray={`0 ${C}`} transform={`rotate(-90 ${w / 2} ${h / 2})`} />
          </svg>
          {hint.text && phase !== 'loading' && <StatusChip tone={hint.tone === 'warn' ? 'warn' : hint.tone === 'ok' ? 'ok' : 'info'}>{hint.text}</StatusChip>}
          {phase === 'challenge' && (
            <div className="absolute inset-x-0 bottom-6 z-10 flex flex-col items-center gap-2 px-4">
              <span className={`grid h-14 w-14 place-items-center rounded-full shadow-lg transition-all duration-150 ${passed ? 'scale-110 bg-emerald-500' : step === 'act' ? 'bg-white text-ink-900' : 'bg-white/70 text-ink-700'}`}>{passed || lastStep ? <Check className="h-7 w-7 text-white" /> : <CurIcon className="h-7 w-7" />}</span>
              <p className="rounded-full bg-black/55 px-4 py-1.5 text-center text-sm font-semibold text-white backdrop-blur">{lastStep ? 'All done — hold still' : step === 'act' && cur ? CHALLENGE_TEXT[cur] : cur ? `Next: ${CHALLENGE_TEXT[cur].replace(/^Slowly /, '').replace(/^Give a /, '')}` : ''}</p>
            </div>)}
          {phase === 'loading' && <div className="absolute inset-0 z-10 grid place-items-center bg-black/60"><div className="text-center"><Loader2 className="mx-auto h-7 w-7 animate-spin" /><p className="mt-2 text-sm">{cam.ready ? 'Preparing the check…' : 'Starting camera…'}</p></div></div>}
          {phase === 'align' && <div className="pointer-events-none absolute inset-x-8 bottom-5 z-10 h-1.5 overflow-hidden rounded-full bg-white/20 backdrop-blur"><div ref={barRef} className="h-full w-0 rounded-full bg-gradient-to-r from-emerald-300 to-emerald-400" /></div>}
          <ShutterFlash on={flash} />
        </Stage>)}
    </ScannerOverlay>
  );
}