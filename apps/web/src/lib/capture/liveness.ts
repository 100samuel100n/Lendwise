/**
 * Active liveness: random head-turn / blink / smile challenges verified live on the device from face landmarks.
 * Uses MediaPipe Face Landmarker (see the setup notes in LivenessScanner). Pure maths lives here so it can be tested without a camera.
 *
 * Honest limit: this runs in the customer's browser, so it is a strong deterrent against photos, replayed videos and casual spoofing,
 * but it is not tamper-proof. Keep the recorded video for review and, for high-risk products, add a server-side or vendor check.
 */
export type Challenge = 'TURN_LEFT' | 'TURN_RIGHT' | 'BLINK' | 'SMILE';
export interface Landmark { x: number; y: number; z?: number }
export interface FaceMetrics { yaw: number; blink: number; smile: number; cx: number; cy: number; width: number }

export const CHALLENGE_TEXT: Record<Challenge | 'CENTRE', string> = {
  CENTRE: 'Look straight at the camera', TURN_LEFT: 'Slowly turn your head to your LEFT', TURN_RIGHT: 'Slowly turn your head to your RIGHT', BLINK: 'Blink twice', SMILE: 'Give a natural smile',
};
/** In the un-mirrored camera image the user's left is the image's right, so turning left moves the nose towards larger x. Flip this if a device mirrors the stream. */
export const YAW_SIGN = 1;
export const THRESH = { turn: 0.16, smile: 0.5, blinkClosed: 0.55, blinkOpen: 0.3, faceMin: 0.26, faceMax: 0.72, centreX: 0.16, centreY: 0.2 };

const NOSE = 1, LEFT_EDGE = 234, RIGHT_EDGE = 454, FOREHEAD = 10, CHIN = 152;
/** yaw: 0 = straight, +ve = turned to the user's left, -ve = right (range about -0.5..0.5). */
export function metricsFromFace(lm: Landmark[], blend: Record<string, number>): FaceMetrics | null {
  if (!lm || lm.length < 455) return null;
  const l = lm[LEFT_EDGE], r = lm[RIGHT_EDGE], n = lm[NOSE]; const span = r.x - l.x; if (!(span > 0.01)) return null;
  const yaw = YAW_SIGN * ((n.x - l.x) / span - 0.5);
  const cx = (l.x + r.x) / 2, cy = (lm[FOREHEAD].y + lm[CHIN].y) / 2;
  return { yaw, blink: Math.min(blend.eyeBlinkLeft ?? 0, blend.eyeBlinkRight ?? 0), smile: ((blend.mouthSmileLeft ?? 0) + (blend.mouthSmileRight ?? 0)) / 2, cx, cy, width: span };
}
export const blendMap = (cats?: { categoryName: string; score: number }[]) => Object.fromEntries((cats ?? []).map((c) => [c.categoryName, c.score]));

export type Quality = 'OK' | 'NO_FACE' | 'MULTIPLE' | 'TOO_FAR' | 'TOO_CLOSE' | 'OFF_CENTRE';
export function faceQuality(m: FaceMetrics | null, faces: number): Quality {
  if (faces === 0 || !m) return 'NO_FACE'; if (faces > 1) return 'MULTIPLE';
  if (m.width < THRESH.faceMin) return 'TOO_FAR'; if (m.width > THRESH.faceMax) return 'TOO_CLOSE';
  if (Math.abs(m.cx - 0.5) > THRESH.centreX || Math.abs(m.cy - 0.5) > THRESH.centreY) return 'OFF_CENTRE';
  return 'OK';
}
export const QUALITY_TEXT: Record<Quality, string> = { OK: 'Good', NO_FACE: 'We can’t see your face', MULTIPLE: 'Only one person should be in view', TOO_FAR: 'Move closer', TOO_CLOSE: 'Move back a little', OFF_CENTRE: 'Centre your face in the oval' };

/** Stateful check for one challenge. Feed it a metrics sample per frame; `done` becomes true when the action was performed. */
export class ChallengeTracker {
  done = false; private eyesOpenSeen = false; private blinks = 0; private closed = false; private held = 0;
  readonly challenge: Challenge;
  constructor(challenge: Challenge) { this.challenge = challenge; }
  feed(m: FaceMetrics) {
    if (this.done) return;
    switch (this.challenge) {
      case 'TURN_LEFT': this.held = m.yaw >= THRESH.turn ? this.held + 1 : 0; break;
      case 'TURN_RIGHT': this.held = m.yaw <= -THRESH.turn ? this.held + 1 : 0; break;
      case 'SMILE': this.held = m.smile >= THRESH.smile ? this.held + 1 : 0; break;
      case 'BLINK':
        if (m.blink < THRESH.blinkOpen) { this.eyesOpenSeen = true; if (this.closed) { this.blinks++; this.closed = false; } }
        else if (m.blink > THRESH.blinkClosed && this.eyesOpenSeen) this.closed = true;
        if (this.blinks >= 2) this.done = true; return;
    }
    if (this.held >= 3) this.done = true; // sustained for a few frames, not a single noisy sample
  }
  get progress() { return this.challenge === 'BLINK' ? Math.min(1, this.blinks / 2) : Math.min(1, this.held / 3); }
}
/** One turn challenge, one expression challenge, in random order (so a pre-recorded clip cannot be replayed). */
export function pickChallenges(rand: () => number = Math.random): Challenge[] {
  const turn: Challenge = rand() < 0.5 ? 'TURN_LEFT' : 'TURN_RIGHT'; const expr: Challenge = rand() < 0.5 ? 'BLINK' : 'SMILE';
  const list: Challenge[] = rand() < 0.5 ? [turn, expr] : [expr, turn]; const other: Challenge = turn === 'TURN_LEFT' ? 'TURN_RIGHT' : 'TURN_LEFT';
  return rand() < 0.5 ? [...list, other] : list;
}