import clsx from 'clsx';

/**
 * Class-name builders with NO 'use client' directive, so Server Components can call them too
 * (a function exported from a client module cannot be called on the server).
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'onDark' | 'outlineOnDark';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BTN_BASE = 'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-medium transition duration-150 ease-out active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0';
const BTN_VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-brand-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.14),0_1px_2px_rgba(7,46,44,.30)] hover:bg-brand-800 active:bg-brand-900 focus-visible:outline-brand-600',
  secondary: 'bg-white text-ink-800 shadow-card ring-1 ring-inset ring-ink-300 hover:bg-ink-50 hover:ring-ink-400 focus-visible:outline-brand-600',
  ghost: 'text-ink-700 hover:bg-ink-100 focus-visible:outline-brand-600',
  danger: 'bg-bad-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.14),0_1px_2px_rgba(127,29,29,.30)] hover:bg-bad-700 focus-visible:outline-bad-600',
  onDark: 'bg-white text-ink-900 shadow-[0_1px_2px_rgba(0,0,0,.25)] hover:bg-accent-100 focus-visible:outline-accent-300',
  outlineOnDark: 'text-white ring-1 ring-inset ring-white/35 hover:bg-white/10 hover:ring-white/60 focus-visible:outline-accent-300',
};
const BTN_SIZE: Record<ButtonSize, string> = { sm: 'px-3.5 py-1.5 text-sm', md: 'px-4 py-2.5 text-sm', lg: 'px-6 py-3.5 text-[15px]' };

/** Class names for anything that should LOOK like a button (e.g. a Next <Link>), so links and buttons never drift apart. */
export const buttonStyles = ({ variant = 'primary', size = 'md', className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) =>
  clsx(BTN_BASE, BTN_VARIANT[variant], BTN_SIZE[size], className);
