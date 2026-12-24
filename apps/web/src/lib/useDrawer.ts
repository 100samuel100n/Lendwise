'use client';
import * as React from 'react';
import { usePathname } from 'next/navigation';

const FOCUSABLE = 'a[href],button:not([disabled]),select:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * State for a slide-in navigation drawer on small screens (public menu, portal sidebar, console sidebar).
 *
 * It exists because a drawer that only closes when you press its own "X" feels broken on a phone. This one closes on EVERY way a person
 * can leave it: choosing any link (even one that points at the page they are already on), a route change, the browser back/forward
 * buttons, a hash change, restoring the page from the back/forward cache, rotating or resizing into the desktop layout, Escape, and
 * a swipe/tap outside. While open it locks background scrolling and keeps keyboard focus inside; while closed (on small screens) it
 * marks the off-screen drawer `inert` so it cannot be tabbed into.
 */
export function useDrawer({ toggleRef, panelRef, breakpoint = 1024 }: { toggleRef?: React.RefObject<HTMLElement>; panelRef: React.RefObject<HTMLElement>; breakpoint?: number }) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const [wide, setWide] = React.useState(true); // assume desktop until measured, so server HTML is never inert
  const refocus = React.useRef(false);
  const wasOpen = React.useRef(false);

  const close = React.useCallback((returnFocus = false) => { refocus.current = returnFocus; setOpen(false); }, []);
  const toggle = React.useCallback(() => setOpen((o) => !o), []);

  // 1. Any navigation closes it.
  React.useEffect(() => { setOpen(false); }, [pathname]);

  // 2. Growing into the desktop layout (rotation, window resize, split-screen) closes it.
  React.useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${breakpoint}px)`);
    const sync = () => { setWide(mq.matches); if (mq.matches) setOpen(false); };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, [breakpoint]);

  // 3. Back/forward, #anchors, and pages restored from the back/forward cache (which would otherwise come back with the menu open).
  React.useEffect(() => {
    const reset = () => setOpen(false);
    window.addEventListener('pageshow', reset); window.addEventListener('hashchange', reset); window.addEventListener('popstate', reset);
    return () => { window.removeEventListener('pageshow', reset); window.removeEventListener('hashchange', reset); window.removeEventListener('popstate', reset); };
  }, []);

  // 4. While open: lock page scroll, close on Escape, keep Tab inside the drawer, move focus in.
  React.useEffect(() => {
    if (!open) return;
    const html = document.documentElement; const body = document.body;
    const prev = { h: html.style.overflow, b: body.style.overflow };
    html.style.overflow = 'hidden'; body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0]; const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !panelRef.current.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !panelRef.current.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => panelRef.current?.querySelector<HTMLElement>('[data-autofocus],a[href]')?.focus({ preventScroll: true }), 60);
    return () => { html.style.overflow = prev.h; body.style.overflow = prev.b; window.removeEventListener('keydown', onKey); window.clearTimeout(t); };
  }, [open, close, panelRef]);

  // 5. Put focus back on the menu button — but only when the person closed it deliberately (Escape / close button), never after following a link.
  React.useEffect(() => {
    if (wasOpen.current && !open && refocus.current) toggleRef?.current?.focus({ preventScroll: true });
    refocus.current = false; wasOpen.current = open;
  }, [open, toggleRef]);

  /** Put on the drawer's root: choosing any link closes the drawer, even when it points at the current page. */
  const onPanelClick = React.useCallback((e: React.MouseEvent) => { if ((e.target as HTMLElement).closest('a[href]')) close(); }, [close]);

  /** Swipe the drawer towards the side it is attached to in order to dismiss it. `side` is where the drawer is attached. */
  const touch = React.useRef({ x: 0, y: 0, t: 0 });
  const swipe = React.useCallback((side: 'left' | 'right') => ({
    onTouchStart: (e: React.TouchEvent) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY, t: Date.now() }; },
    onTouchEnd: (e: React.TouchEvent) => {
      const t = e.changedTouches[0]; const dx = t.clientX - touch.current.x; const dy = t.clientY - touch.current.y;
      const toward = side === 'right' ? dx : -dx;
      if (toward > 64 && Math.abs(dy) < 48 && Date.now() - touch.current.t < 600) close();
    },
  }), [close]);

  return { open, setOpen, close, toggle, onPanelClick, swipe, inert: !open && !wide };
}
