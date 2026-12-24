import * as React from 'react';
import Link from 'next/link';

/** The engraved rosette, tinted by colour utilities (see globals.css → .rosette). Decorative: hidden from assistive technology. */
export function Rosette({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`rosette pointer-events-none absolute block ${className}`} />;
}

/**
 * Header for inner pages.
 *  tone="dark"  — deep verdigris with the rosette; for the showpiece pages (loans, countries, security)
 *  tone="light" — quiet white band with a hairline; for working pages (calculator, FAQ, legal …)
 */
export function PageHero({ title, children, tone = 'light', crumbs, actions, narrow }: { title: string; children?: React.ReactNode; tone?: 'dark' | 'light'; crumbs?: [string, string?][]; actions?: React.ReactNode; narrow?: boolean }) {
  const dark = tone === 'dark';
  return (
    <section className={dark ? 'on-dark relative isolate overflow-hidden bg-brand-950 text-white' : 'border-b border-ink-200/80 bg-white'}>
      {dark && <Rosette className="-right-40 -top-48 -z-10 h-[34rem] w-[34rem] bg-accent-300/[.15] sm:-right-24 sm:h-[40rem] sm:w-[40rem]" />}
      <div className={`wrap ${narrow ? 'max-w-3xl' : ''} py-12 sm:py-16`}>
        {crumbs && (
          <nav aria-label="Breadcrumb" className={`mb-4 text-sm ${dark ? 'text-brand-200' : 'text-ink-500'}`}>
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {crumbs.map(([label, href], i) => (
                <li key={label} className="flex items-center gap-2">
                  {i > 0 && <span aria-hidden className="opacity-50">/</span>}
                  {href ? <Link href={href} className="underline-offset-4 hover:underline">{label}</Link> : <span aria-current="page">{label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className={`max-w-3xl font-display text-[2.1rem] font-normal leading-[1.1] sm:text-5xl ${dark ? 'text-white' : 'text-ink-900'}`}>{title}</h1>
        {children && <div className={`mt-4 max-w-2xl text-[17px] leading-7 ${dark ? 'text-ink-200' : 'text-ink-600'}`}>{children}</div>}
        {actions && <div className="mt-7 flex flex-wrap gap-3">{actions}</div>}
      </div>
    </section>
  );
}

/** Section heading used inside pages: one serif headline, an optional lead, an optional action on the right. */
export function SectionHead({ title, children, action, className = '' }: { title: string; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={`mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 sm:mb-10 ${className}`}>
      <div className="max-w-2xl">
        <h2 className="font-display text-[1.75rem] font-normal leading-tight text-ink-900 sm:text-4xl">{title}</h2>
        {children && <p className="mt-3 text-[17px] leading-7 text-ink-600">{children}</p>}
      </div>
      {action}
    </div>
  );
}
