import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Responsible online lending';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Social-share card (Facebook, LinkedIn, WhatsApp, X, Slack …). Uses the brand name from NEXT_PUBLIC_BRAND_NAME. */
export default function Image() {
  const brand = process.env.NEXT_PUBLIC_BRAND_NAME || 'Meridian Credit';
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg,#0b1f2a 0%,#0f4c4a 55%,#0f766e 100%)', color: 'white', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, letterSpacing: 1 }}>{brand}</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.08 }}>Clear, regulated loans.</div>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.08, color: '#5eead4' }}>Costs shown upfront.</div>
        </div>
        <div style={{ display: 'flex', fontSize: 30, opacity: 0.85 }}>Personal · Business · Mortgage · Vehicle · Education</div>
      </div>
    ),
    size,
  );
}