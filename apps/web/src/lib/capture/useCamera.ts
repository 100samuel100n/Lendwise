'use client';
import * as React from 'react';

/** Camera access with the best available quality: 1080p, continuous autofocus where supported, optional torch. */
export function useCamera(active: boolean, facing: 'user' | 'environment', res: { width: number; height: number } = { width: 1920, height: 1080 }) {
  const resW = res.width, resH = res.height;
  const elRef = React.useRef<HTMLVideoElement | null>(null); const streamRef = React.useRef<MediaStream | null>(null);
  const [size, setSize] = React.useState({ w: 1280, h: 720 }); const [error, setError] = React.useState<string | null>(null); const [ready, setReady] = React.useState(false);
  const [torch, setTorchState] = React.useState({ supported: false, on: false });
  /** Attach the live stream to whichever <video> is currently mounted (the element changes between scanner screens). */
  const bind = React.useCallback((v: HTMLVideoElement) => {
    const sync = () => v.videoWidth && setSize({ w: v.videoWidth, h: v.videoHeight });
    v.srcObject = streamRef.current; v.muted = true; v.onloadedmetadata = sync; v.onresize = sync; void v.play().catch(() => undefined); sync();
  }, []);
  const videoRef = React.useCallback((el: HTMLVideoElement | null) => { elRef.current = el; if (el && streamRef.current) bind(el); }, [bind]);
  const getVideo = React.useCallback(() => elRef.current, []);
  const stop = React.useCallback(() => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setReady(false); setTorchState({ supported: false, on: false }); }, []);

  React.useEffect(() => {
    if (!active) { stop(); return; }
    let cancelled = false; setError(null);
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setError('Camera capture needs a secure (https) connection. Please upload photos instead.');
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: resW }, height: { ideal: resH }, frameRate: { ideal: 30 } }, audio: false });
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = s; const track = s.getVideoTracks()[0]; const caps: any = track.getCapabilities?.() ?? {};
        try { if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as any] }); } catch { /* optional */ }
        if (elRef.current) bind(elRef.current);
        setTorchState({ supported: !!caps.torch, on: false }); setReady(true);
      } catch (e) { setError((e as DOMException).name === 'NotAllowedError' ? 'Camera access was blocked. Allow it in your browser settings, or upload photos instead.' : 'No usable camera was found. Please upload photos instead.'); }
    })();
    return () => { cancelled = true; stop(); };
  }, [active, facing, stop, bind, resW, resH]);

  const setTorch = async (on: boolean) => { const t = streamRef.current?.getVideoTracks()[0]; try { await t?.applyConstraints({ advanced: [{ torch: on } as any] }); setTorch2(on); } catch { /* unsupported */ } };
  const setTorch2 = (on: boolean) => setTorchState((s) => ({ ...s, on }));
  return { videoRef, getVideo, streamRef, size, error, ready, torch, setTorch };
}