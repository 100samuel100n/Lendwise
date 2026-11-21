'use client';
import * as React from 'react';
import { api, ApiError } from '@lending/api-client';
import { Button, ErrorAlert, StatusBadge } from '@lending/ui';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, Loader2, RefreshCw, ScanFace, Smile, Sun, User } from 'lucide-react';
import { blendMap, CHALLENGE_TEXT, ChallengeTracker, faceQuality, metricsFromFace, pickChallenges, QUALITY_TEXT, type Challenge, type Quality } from '@/lib/capture/liveness';
import { useCamera } from '@/lib/capture/useCamera';
import { CaptureCard, ProgressBar, ScannerOverlay, ShutterFlash, Stage, StatusChip } from './ScannerUi';

/**
 * Selfie liveness check. With the face model installed it is ACTIVE: random head-turn / blink / smile challenges are verified live from facial landmarks.
 * Without the model it falls back to timed prompts ("basic mode"); the recording is kept either way so a reviewer can check it.
 *
 * One-time setup (see the notes delivered with this file):
 *   npm i @mediapipe/tasks-vision -w apps/web
 *   copy node_modules/@mediapipe/tasks-vision/wasm  ->  apps/web/public/mediapipe/wasm
 *   download face_landmarker.task                    ->  apps/web/public/mediapipe/face_landmarker.task
 */
interface DocRef { id: string; status: string }
type Phase = 'intro' | 'loading' | 'align' | 'challenge' | 'confirm' | 'failed' | 'uploading';
const ICON: Record<Challenge | 'CENTRE', React.ComponentType<{ className?: string }>> = { CENTRE: User, TURN_LEFT: ArrowLeft, TURN_RIGHT: ArrowRight, BLINK: Eye, SMILE: Smile };
const CHALLENGE_TIMEOUT_MS = 9000; const BASIC_STEP_MS = 3000;

let landmarkerPromise: Promise<any> | null = null;
function loadLandmarker(): Promise<any> {
  landmarkerPromise ??= (async () => {
    // @ts-ignore — optional dependency; if it (or the model files) are missing we fall back to basic mode
    const vision: any = await import('@mediapipe/tasks-vision');
    const fileset = await vision.FilesetResolver.forVisionTasks('/mediapipe/wasm');
    const make = (delegate: 'GPU' | 'CPU') => vision.FaceLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: '/mediapipe/face_landmarker.task', delegate }, runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true });
    try { return await make('GPU'); } catch { return await make('CPU'); }
  })().catch((e) => { landmarkerPromise = null; throw e; });
  return landmarkerPromise;
}
const mimeFor = () => ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function LivenessScanner({ applicationId, existing, onComplete, consented = true }: { applicationId?: string; existing?: DocRef | null; onComplete: (doc: { id: string }, extra: { videoDocumentId?: string }) => void; consented?: boolean }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div>
      <CaptureCard icon={<ScanFace className="h-6 w-6" />} done={!!existing} tone={consented ? 'brand' : 'locked'}
        title="Facial check"
        description={consented ? 'A short guided check (about 15 seconds) that confirms it is really you. You will turn your head and make a simple expression. The recording is kept as part of your verification record.' : 'Give your consent above to unlock the facial check. It is required to continue and cannot be skipped.'}
        doneLabel={<span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />Completed <StatusBadge status={existing?.status} /></span>}
        action={<Button disabled={!consented} onClick={() => setOpen(true)} variant={existing ? 'secondary' : 'primary'}><ScanFace className="h-4 w-4" />{existing ? 'Redo check' : 'Start check'}</Button>} />
      {open && consented && <LivenessSession applicationId={applicationId} existing={existing} onClose={() => setOpen(false)} onComplete={(d, x) => { onComplete(d, x); setOpen(false); }} />}
    </div>
  );
}

function LivenessSession({ applicationId, existing, onClose, onComplete }: { applicationId?: string; existing?: DocRef | null; onClose: () => void; onComplete: (doc: { id: string }, extra: { videoDocumentId?: string }) => void }) {
  const [phase, setPhase] = React.useState<Phase>('intro'); const phaseRef = React.useRef<Phase>('intro'); const go = (p: Phase) => { phaseRef.current = p; setPhase(p); };
  const cam = useCamera(phase !== 'intro' && phase !== 'uploading' && phase !== 'confirm', 'user');
  const lmRef = React.useRef<any>(null); const [basic, setBasic] = React.useState(false); const [modelReady, setModelReady] = React.useState(false);
  const [quality, setQuality] = React.useState<Quality>('NO_FACE'); const [challenges, setChallenges] = React.useState<Challenge[]>(() => pickChallenges()); const [idx, setIdx] = React.useState(0); const [progress, setProgress] = React.useState(0); const [passedFlash, setPassedFlash] = React.useState(false);
  const [flash, setFlash] = React.useState(false); const [failMsg, setFailMsg] = React.useState(''); const [err, setErr] = React.useState<ApiError | null>(null);
  const [clip, setClip] = React.useState<{ blob: Blob; url: string; type: string } | null>(null); const stillRef = React.useRef<Blob | null>(null);
  const recRef = React.useRef<MediaRecorder | null>(null); const chunksRef = React.useRef<BlobPart[]>([]); const trackerRef = React.useRef<ChallengeTracker | null>(null); const idxRef = React.useRef(0);
  const okRef = React.useRef(0); const lostRef = React.useRef(0); const startedRef = React.useRef(0); const attemptsRef = React.useRef(0);

  const begin = async () => { go('loading'); try { lmRef.current = await loadLandmarker(); setBasic(false); } catch { lmRef.current = null; setBasic(true); } setModelReady(true); };
  React.useEffect(() => { if (phase === 'loading' && cam.ready && modelReady) go('align'); }, [phase, cam.ready, modelReady]);

  const grabStill = React.useCallback(async () => {
    const v = cam.getVideo(); if (!v || !v.videoWidth) return; const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d')!.drawImage(v, 0, 0);
    stillRef.current = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.95));
  }, [cam]);
  const startRecording = () => {
    const s = cam.streamRef.current; const mime = mimeFor(); chunksRef.current = []; if (!s || !mime) return;
    const rec = new MediaRecorder(s, { mimeType: mime, videoBitsPerSecond: 2_500_000 }); rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data); rec.start(); recRef.current = rec;
  };
  const stopRecording = () => new Promise<Blob | null>((resolve) => {
    const rec = recRef.current; recRef.current = null; if (!rec || rec.state === 'inactive') return resolve(null);
    rec.onstop = () => resolve(new Blob(chunksRef.current, { type: (rec.mimeType || 'video/webm').split(';')[0] })); rec.stop();
  });
  const fail = React.useCallback(async (msg: string) => { await stopRecording(); attemptsRef.current++; setFailMsg(msg); go('failed'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const finish = React.useCallback(async () => {
    const blob = await stopRecording(); navigator.vibrate?.(40); setFlash(true); setTimeout(() => setFlash(false), 200);
    if (!blob || !stillRef.current) return fail('The recording did not save. Please try again.');
    setClip({ blob, url: URL.createObjectURL(blob), type: blob.type }); go('confirm');
  }, [fail]); // eslint-disable-line react-hooks/exhaustive-deps
  const startChallenges = React.useCallback(async () => { await grabStill(); startRecording(); idxRef.current = 0; setIdx(0); trackerRef.current = new ChallengeTracker(challenges[0]); startedRef.current = Date.now(); lostRef.current = 0; go('challenge'); }, [challenges, grabStill]); // eslint-disable-line react-hooks/exhaustive-deps
  const advance = React.useCallback(async () => {
    setPassedFlash(true); await sleep(650); setPassedFlash(false); const next = idxRef.current + 1;
    if (next >= challenges.length) return finish();
    idxRef.current = next; setIdx(next); setProgress(0); trackerRef.current = new ChallengeTracker(challenges[next]); startedRef.current = Date.now(); lostRef.current = 0;
  }, [challenges, finish]);

  // ---- verified (landmark) mode
  React.useEffect(() => {
    if ((phase !== 'align' && phase !== 'challenge') || !cam.ready || basic || !lmRef.current) return; let stop = false; let raf = 0; let last = -1; let advancing = false;
    const loop = () => {
      if (stop) return; const v = cam.getVideo();
      if (v && v.readyState >= 2 && v.currentTime !== last) {
        last = v.currentTime; let res: any; try { res = lmRef.current.detectForVideo(v, performance.now()); } catch { res = null; }
        const faces = res?.faceLandmarks?.length ?? 0; const m = faces ? metricsFromFace(res.faceLandmarks[0], blendMap(res.faceBlendshapes?.[0]?.categories)) : null; const q = faceQuality(m, faces); setQuality(q);
        if (phaseRef.current === 'align') { okRef.current = q === 'OK' ? okRef.current + 1 : 0; if (okRef.current >= 15) { okRef.current = 0; void startChallenges(); } }
        else if (phaseRef.current === 'challenge' && !advancing) {
          if (q === 'NO_FACE' || q === 'MULTIPLE') { lostRef.current++; if (lostRef.current > 45) { stop = true; void fail(q === 'MULTIPLE' ? 'More than one face was in view. Please do the check alone.' : 'We lost sight of your face. Keep it in view and try again.'); return; } } else lostRef.current = 0;
          const t = trackerRef.current; if (t && m) { t.feed(m); setProgress(t.progress); if (t.done) { advancing = true; void advance().then(() => { advancing = false; }); } }
          if (Date.now() - startedRef.current > CHALLENGE_TIMEOUT_MS && !advancing) { stop = true; void fail(`We didn’t see “${CHALLENGE_TEXT[challenges[idxRef.current]]}”. Please try again and move a little more clearly.`); return; }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); return () => { stop = true; cancelAnimationFrame(raf); };
  }, [phase, cam.ready, basic, challenges, startChallenges, advance, fail, cam]);

  // ---- basic mode (timed prompts; nothing is verified on the device)
  React.useEffect(() => {
    if (!basic || phase !== 'align' || !cam.ready) return; let stop = false;
    (async () => {
      setQuality('OK'); await sleep(1800); if (stop) return; await grabStill(); startRecording(); go('challenge');
      for (let i = 0; i < challenges.length && !stop; i++) { idxRef.current = i; setIdx(i); setProgress(0); const t0 = Date.now(); while (Date.now() - t0 < BASIC_STEP_MS && !stop) { setProgress((Date.now() - t0) / BASIC_STEP_MS); await sleep(80); } }
      if (!stop) await finish();
    })();
    return () => { stop = true; };
  }, [basic, phase === 'align', cam.ready]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => () => { void stopRecording(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const retry = () => { setChallenges(pickChallenges()); setIdx(0); setProgress(0); setClip(null); stillRef.current = null; setErr(null); okRef.current = 0; go('loading'); };

  const upload = async () => {
    if (!clip || !stillRef.current) return; go('uploading'); setErr(null);
    const send = async (b: Blob, kind: string, name: string, replace?: DocRef | null) => { const fd = new FormData(); fd.append('file', new File([b], name, { type: b.type })); fd.append('kind', kind); if (applicationId) fd.append('applicationId', applicationId); if (replace) fd.append('replaces', replace.id); return (await api('/me/documents', { form: fd })) as { id: string }; };
    try { const video = await send(clip.blob, 'SELFIE_LIVENESS_VIDEO', `liveness.${clip.type.includes('mp4') ? 'mp4' : 'webm'}`); const still = await send(stillRef.current, 'SELFIE_LIVENESS', 'selfie.jpg', existing); onComplete(still, { videoDocumentId: video.id }); }
    catch (e) { setErr(e as ApiError); go('confirm'); }
  };

  const cur = phase === 'challenge' ? challenges[idx] : null; const CurIcon = ICON[cur ?? 'CENTRE']; const ok = quality === 'OK'; const { w, h } = cam.size;
  const rx = Math.min(w * 0.3, h * 0.3 * 0.78), ry = rx / 0.78; const C = 2 * Math.PI * ((rx + ry) / 2);
  const chip = phase === 'align' ? (ok ? 'Perfect — hold still' : QUALITY_TEXT[quality]) : cur ? CHALLENGE_TEXT[cur] : '';
  const steps = challenges.map((c, i) => ({ label: `${i + 1}`, state: (phase === 'challenge' && i === idx ? 'current' : phase === 'confirm' || phase === 'uploading' || (phase === 'challenge' && i < idx) ? 'done' : 'todo') as 'current' | 'done' | 'todo' }));

  return (
    <ScannerOverlay eyebrow="Facial check" title="Let’s confirm it’s you" subtitle={phase === 'intro' ? 'It takes about 15 seconds. Nothing is shared until you confirm the recording.' : basic && phase !== 'confirm' ? 'Basic mode — a reviewer will check your recording' : undefined} onClose={onClose} steps={phase === 'challenge' || phase === 'confirm' ? steps : undefined}>
      <ErrorAlert error={err} />
      {phase === 'intro' ? (
        <div className="w-full max-w-lg rounded-3xl bg-white/[0.06] p-7 ring-1 ring-inset ring-white/15 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          <p className="font-display text-2xl font-semibold">Before you start</p><p className="mt-1 text-sm text-ink-300">Four quick things for a smooth check.</p>
          <ul className="mt-4 space-y-3 text-sm text-ink-100">{[[Sun, 'Face a light source — avoid strong light behind you'], [User, 'Remove sunglasses, hats and masks; keep your face fully in view'], [ScanFace, 'Do it alone, with your face centred in the oval'], [Eye, 'Follow 2–3 quick instructions, like turning your head or blinking']].map(([I, t]: any) => <li key={t} className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-400/30 to-brand-700/30 ring-1 ring-inset ring-white/15"><I className="h-4 w-4 text-brand-100" /></span><span className="pt-1">{t}</span></li>)}</ul>
          <Button size="lg" className="mt-7 w-full" onClick={begin}>I’m ready — start</Button></div>
      ) : phase === 'failed' ? (
        <div className="max-w-md rounded-3xl bg-white/[0.06] p-7 text-center ring-1 ring-inset ring-white/15 backdrop-blur-xl"><p className="font-display text-2xl font-semibold">Let’s try that again</p><p className="mt-2 text-sm text-ink-200">{failMsg}</p>{attemptsRef.current >= 3 && <p className="mt-2 text-xs text-amber-300">Still having trouble? Try better lighting, or contact support from Messages.</p>}<div className="mt-5 flex justify-center gap-3"><Button variant="secondary" onClick={onClose}>Close</Button><Button onClick={retry}><RefreshCw className="h-4 w-4" />Try again</Button></div></div>
      ) : phase === 'confirm' && clip ? (
        <div className="flex w-full flex-col items-center gap-4"><Stage size={{ w: 4, h: 3 }}><video src={clip.url} controls playsInline className="absolute inset-0 h-full w-full -scale-x-100 object-cover" /></Stage>
          <p className="max-w-md text-center text-sm text-ink-200">Your face should be clear and well lit throughout. We keep this recording as part of your identity verification.</p>
          <div className="flex gap-3"><Button variant="secondary" onClick={retry}><RefreshCw className="h-4 w-4" />Redo</Button><Button onClick={upload}><CheckCircle2 className="h-4 w-4" />Use this recording</Button></div></div>
      ) : phase === 'uploading' ? <div className="flex flex-col items-center gap-4 rounded-3xl bg-white/[0.05] px-10 py-12 text-center ring-1 ring-inset ring-white/10 backdrop-blur"><span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-400/15 ring-1 ring-inset ring-emerald-300/30"><Loader2 className="h-7 w-7 animate-spin text-emerald-300" /></span><div><p className="font-display text-xl font-semibold">Securely uploading</p><p className="mt-1 text-sm text-ink-300">Your recording is encrypted before it is stored.</p></div></div>
      : cam.error ? <div className="max-w-md rounded-2xl bg-white/10 p-6 text-center text-sm">{cam.error}<div className="mt-4"><Button variant="secondary" onClick={onClose}>Close</Button></div></div>
      : (
        <Stage size={cam.size}>
          <video ref={cam.videoRef} playsInline muted className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
          <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full" aria-hidden>
            <path fillRule="evenodd" fill="rgba(0,0,0,0.55)" d={`M0 0H${w}V${h}H0Z M${w / 2 - rx} ${h / 2}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`} />
            <ellipse cx={w / 2} cy={h / 2} rx={rx} ry={ry} fill="none" stroke={passedFlash ? '#34d399' : ok || phase === 'challenge' ? '#34d399' : 'rgba(255,255,255,0.85)'} strokeWidth={Math.max(3, w * 0.005)} style={{ transition: 'stroke .2s' }} />
            {phase === 'challenge' && <ellipse cx={w / 2} cy={h / 2} rx={rx + w * 0.012} ry={ry + w * 0.012} fill="none" stroke="#ffffff" strokeWidth={Math.max(4, w * 0.007)} strokeLinecap="round" strokeDasharray={`${C * progress} ${C}`} transform={`rotate(-90 ${w / 2} ${h / 2})`} style={{ transition: 'stroke-dasharray .12s linear' }} />}
          </svg>
          {chip && <StatusChip tone={phase === 'align' && !ok ? 'warn' : 'ok'}>{chip}</StatusChip>}
          {phase === 'challenge' && cur && <div className="absolute inset-x-0 bottom-8 z-10 flex flex-col items-center gap-2"><span className={`grid h-14 w-14 place-items-center rounded-full shadow-lg transition ${passedFlash ? 'scale-110 bg-emerald-500' : 'bg-white text-ink-900'}`}>{passedFlash ? <Check className="h-7 w-7 text-white" /> : <CurIcon className="h-7 w-7" />}</span></div>}
          {phase === 'loading' && <div className="absolute inset-0 z-10 grid place-items-center bg-black/60"><div className="text-center"><Loader2 className="mx-auto h-7 w-7 animate-spin" /><p className="mt-2 text-sm">Preparing the check…</p></div></div>}
          {phase === 'align' && ok && <ProgressBar value={Math.min(1, okRef.current / 15)} />}<ShutterFlash on={flash} />
        </Stage>)}
    </ScannerOverlay>
  );
}