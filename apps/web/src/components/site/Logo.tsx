import Link from 'next/link';

export const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? 'Meridian Credit';

/**
 * The monogram tile: a serif initial in brass on deep verdigris with an engraved hairline — the feel of a bank's seal,
 * derived from the brand name so renaming the product (NEXT_PUBLIC_BRAND_NAME) never leaves a stale icon behind.
 */
export function LogoMark({ className = 'h-9 w-9 text-[22px]' }: { className?: string }) {
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center rounded-[10px] bg-brand-800 font-display font-medium leading-none text-accent-300 shadow-[inset_0_0_0_1px_rgba(216,185,101,.38),0_1px_2px_rgba(7,46,44,.25)] ${className}`}>
      <span className="-mt-px">{BRAND.trim().charAt(0).toUpperCase()}</span>
    </span>
  );
}

/** Wordmark: first word in the ink colour, the rest lighter — "Meridian Credit". */
export function Wordmark({ onDark }: { onDark?: boolean }) {
  const [first, ...rest] = BRAND.trim().split(/\s+/);
  return (
    <span className={`font-display text-[1.3rem] font-medium leading-none tracking-tight ${onDark ? 'text-white' : 'text-ink-900'}`}>
      {first}{rest.length > 0 && <span className={`ml-1.5 font-normal ${onDark ? 'text-ink-300' : 'text-ink-500'}`}>{rest.join(' ')}</span>}
    </span>
  );
}

export function Logo({ href = '/', onDark, className = '' }: { href?: string; onDark?: boolean; className?: string }) {
  return (
    <Link href={href} aria-label={`${BRAND} home`} className={`group inline-flex items-center gap-3 rounded-lg ${className}`}>
      <LogoMark /><Wordmark onDark={onDark} />
    </Link>
  );
}
