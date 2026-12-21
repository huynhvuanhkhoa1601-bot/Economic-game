import { io, type Socket } from 'socket.io-client';

export const socket: Socket = io('/', {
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
      resolve({ ok: false, error: 'Kết nối tạm gián đoạn, vui lòng thử lại.' } as T);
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
