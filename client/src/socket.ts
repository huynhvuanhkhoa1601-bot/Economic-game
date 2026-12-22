import { io, type Socket } from 'socket.io-client';

function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/**
 * Backend origin for API & Socket.IO.
 * Empty string uses same-origin (localhost / Render single-host deploy).
 * On Vercel, set VITE_SERVER_URL=https://<your-backend>.onrender.com for multi-device multiplayer.
 */
export const API_BASE = normalizeServerUrl(import.meta.env.VITE_SERVER_URL ?? '');

export const IS_VERCEL_WITHOUT_BACKEND =
  !API_BASE && typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');

const MISSING_BACKEND_MSG =
  'Chưa gắn máy chủ phòng chơi (VITE_SERVER_URL) trên Vercel. Hãy deploy Backend lên Render rồi thêm VITE_SERVER_URL trong Vercel Settings → Environment Variables và Redeploy (hoặc bấm "Thử nghiệm 1 máy").';

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export const socket: Socket = io(API_BASE || '/', {
  autoConnect: !IS_VERCEL_WITHOUT_BACKEND,
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 4000,
});

export function emitAck<T = { ok: boolean; error?: string }>(
  event: string,
  payload?: unknown,
  timeoutMs = 15000
): Promise<T> {
  if (IS_VERCEL_WITHOUT_BACKEND) {
    return Promise.resolve({ ok: false, error: MISSING_BACKEND_MSG } as T);
  }

  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({
        ok: false,
        error: 'Máy chủ phòng chơi chưa phản hồi (nếu dùng Render gói miễn phí, chờ ~40s để server thức dậy rồi bấm lại).',
      } as T);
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
