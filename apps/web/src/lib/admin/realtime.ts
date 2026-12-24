'use client';
import { useEffect, useRef } from 'react';
import { api } from '@lending/api-client';

/**
 * Real-time updates: Socket.IO on the same origin (/ws) when the edge routes WebSockets; otherwise falls back to polling.
 * Payloads are non-sensitive (ids, statuses). Handlers should refetch authoritative data.
 */
export function useRealtime(handlers: Record<string, (p: any) => void>, pollPath?: string, pollMs = 30000) {
  const ref = useRef(handlers); ref.current = handlers;
  useEffect(() => {
    let socket: any; let timer: any; let alive = true;
    (async () => {
      try {
        const { io } = await import('socket.io-client');
        socket = io('/', { path: '/ws', withCredentials: true, transports: ['websocket', 'polling'], reconnectionAttempts: 3, timeout: 4000 });
        Object.keys(ref.current).forEach((ev) => socket.on(ev, (p: any) => ref.current[ev]?.(p)));
        socket.on('connect_error', () => { socket?.close(); startPolling(); });
      } catch { startPolling(); }
    })();
    function startPolling() { if (!pollPath || timer || !alive) return; timer = setInterval(() => api(pollPath).then((r) => ref.current.poll?.(r)).catch(() => undefined), pollMs); }
    return () => { alive = false; socket?.close(); if (timer) clearInterval(timer); };
  }, [pollPath, pollMs]);
}
