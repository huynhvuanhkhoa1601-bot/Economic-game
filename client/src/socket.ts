import { io, type Socket } from 'socket.io-client';

/**
 * Backend origin for API & Socket.IO.
 * Empty string uses same-origin (localhost / Render single-host deploy).
 * On Vercel, set VITE_SERVER_URL=https://<your-backend>.onrender.com for multi-device multiplayer.
 */
export const API_BASE = (import.meta.env.VITE_SERVER_URL ?? '').trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export const socket: Socket = io(API_BASE || '/', {
  autoConnect: true,
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 4000,
});

export function emitAck<T = { ok: boolean; error?: string }>(
  event: string,
  payload?: unknown,
  timeoutMs = 8000
): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, error: 'Không kết nối được tới máy chủ phòng chơi (kiểm tra VITE_SERVER_URL hoặc server).' } as T);
    }, timeoutMs);

    const done = (res: T) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    };

    if (payload === undefined) {
      socket.emit(event, done);
    } else {
      socket.emit(event, payload, done);
    }
  });
}
