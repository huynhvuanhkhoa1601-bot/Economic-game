import cors from 'cors';
import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { Server } from 'socket.io';
import type { Role } from '../shared/types';
import { RoomManager } from './roomManager';

const PORT = Number(process.env.PORT ?? 3001);
const app = express();
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' },
  pingTimeout: 60000,
  pingInterval: 25000,
});

interface ClientSession {
  roomCode: string;
  role: Role;
  teamId?: string;
}

const sessions = new Map<string, ClientSession>();

const manager = new RoomManager((roomCode) => {
  for (const [socketId, session] of sessions.entries()) {
    if (session.roomCode !== roomCode) continue;
    const snap = manager.getSnapshot(roomCode, session.role);
    if (snap) {
      io.to(socketId).emit('room:state', snap);
    }
  }
});

function getLanAddresses(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  // Prefer standard private Wi-Fi LAN ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x) ahead of virtual VPN adapters
  const rank = (ip: string) =>
    ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3;
  return ips.sort((a, b) => rank(a) - rank(b));
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, game: 'Market Frenzy', port: PORT, lanIps: getLanAddresses() });
});

app.get('/api/rooms/:code/info', (req, res) => {
  const room = manager.getRoom(req.params.code);
  if (!room) return res.status(404).json({ ok: false, error: 'Room not found' });
  res.json({
    ok: true,
    roomCode: room.roomCode,
    phase: room.phase,
    round: room.round,
    teams: room.teams.map((t) => ({ id: t.id, name: t.name, role: t.role, isBot: t.isBot, memberCount: t.members.length })),
  });
});

app.get('/api/rooms/:code/export.json', (req, res) => {
  const token = String(req.query.token ?? req.header('x-host-token') ?? '');
  if (!manager.verifyHostToken(req.params.code, token)) {
    return res.status(403).json({ ok: false, error: 'Host authorization required' });
  }
  const snap = manager.getSnapshot(req.params.code, 'host');
  if (!snap) return res.status(404).json({ ok: false, error: 'Room not found' });
  res.setHeader('Content-Disposition', `attachment; filename="market-frenzy-${snap.roomCode}.json"`);
  res.json(snap);
});

app.get('/api/rooms/:code/export.csv', (req, res) => {
  const token = String(req.query.token ?? req.header('x-host-token') ?? '');
  if (!manager.verifyHostToken(req.params.code, token)) {
    return res.status(403).send('Host authorization required');
  }
  const csv = manager.exportCsv(req.params.code);
  if (!csv) return res.status(404).send('Room not found');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="market-frenzy-${req.params.code.toUpperCase()}.csv"`);
  res.send('\uFEFF' + csv);
});

// Serve built React app in production if present
const distClient = path.resolve(process.cwd(), 'dist', 'client');
if (fs.existsSync(distClient)) {
  app.use(express.static(distClient));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distClient, 'index.html'));
  });
}

const onlineRooms = new Map<string, unknown>();

io.on('connection', (socket) => {
  socket.on('online_room:join', (payload: { roomCode: string; initialState?: unknown }) => {
    const code = String(payload?.roomCode || '').trim().toUpperCase();
    if (!code) return;
    socket.join(`online:${code}`);
    if (!onlineRooms.has(code) && payload.initialState) {
      onlineRooms.set(code, payload.initialState);
    }
    const existing = onlineRooms.get(code);
    if (existing) {
      socket.emit('online_room:state', existing);
    }
  });

  socket.on('online_room:claim_role', (payload: { roomCode: string; role: 'restaurant' | 'trader'; name: string }) => {
    const code = String(payload?.roomCode || '').trim().toUpperCase();
    if (!code) return;
    socket.join(`online:${code}`);
    const existing = onlineRooms.get(code) as Record<string, unknown> | undefined;
    if (existing) {
      if (payload.role === 'restaurant') existing.restaurantName = payload.name;
      else existing.traderName = payload.name;
      io.to(`online:${code}`).emit('online_room:state', existing);
    }
  });

  socket.on('online_room:sync', (payload: { roomCode: string; state: unknown }) => {
    const code = String(payload?.roomCode || '').trim().toUpperCase();
    if (!code || !payload?.state) return;
    onlineRooms.set(code, payload.state);
    socket.to(`online:${code}`).emit('online_room:state', payload.state);
  });

  socket.on('host:create_room', (cb) => {
    const room = manager.createRoom(socket.id);
    sessions.set(socket.id, { roomCode: room.roomCode, role: 'host' });
    const snap = manager.getSnapshot(room.roomCode, 'host');
    cb?.({ ok: true, roomCode: room.roomCode, hostToken: room.hostToken, snapshot: snap });
    socket.emit('room:state', snap);
  });

  socket.on('host:rejoin_room', ({ roomCode, hostToken }, cb) => {
    const room = manager.getRoom(roomCode);
    if (!room) return cb?.({ ok: false, error: 'Room not found' });
    if (!manager.verifyHostToken(roomCode, hostToken)) {
      return cb?.({ ok: false, error: 'Invalid host token' });
    }
    room.hostSocketId = socket.id;
    sessions.set(socket.id, { roomCode: room.roomCode, role: 'host' });
    const snap = manager.getSnapshot(room.roomCode, 'host');
    cb?.({ ok: true, snapshot: snap });
    socket.emit('room:state', snap);
  });

  socket.on('player:join_team', ({ roomCode, teamId, playerName }, cb) => {
    const res = manager.joinTeam(roomCode, teamId, socket.id, playerName);
    if (!res.ok || !res.team) return cb?.(res);
    const code = roomCode.trim().toUpperCase();
    sessions.set(socket.id, { roomCode: code, role: res.team.role, teamId: res.team.id });
    const snap = manager.getSnapshot(code, res.team.role);
    cb?.({ ok: true, teamId: res.team.id, role: res.team.role, snapshot: snap });
    socket.emit('room:state', snap);
  });

  socket.on('player:create_and_join_team', ({ roomCode, teamName, role, playerName }, cb) => {
    const created = manager.createTeam(roomCode, teamName, role, false);
    if (!created.ok || !created.team) return cb?.(created);
    const joined = manager.joinTeam(roomCode, created.team.id, socket.id, playerName);
    if (!joined.ok || !joined.team) return cb?.(joined);
    const code = roomCode.trim().toUpperCase();
    sessions.set(socket.id, { roomCode: code, role: joined.team.role, teamId: joined.team.id });
    const snap = manager.getSnapshot(code, joined.team.role);
    cb?.({ ok: true, teamId: joined.team.id, role: joined.team.role, snapshot: snap });
    socket.emit('room:state', snap);
  });

  // ---- Host Controls ----
  socket.on('host:add_team', ({ name, role }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.createTeam(s.roomCode, name, role, false));
  });

  socket.on('host:remove_team', ({ teamId }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.removeTeam(s.roomCode, teamId));
  });

  socket.on('host:spawn_bots', (cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.spawnBots(s.roomCode));
  });

  socket.on('host:update_config', (config, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.updateConfig(s.roomCode, config));
  });

  socket.on('host:start_game', (cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.startGame(s.roomCode));
  });

  socket.on('host:toggle_pause', (cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.togglePause(s.roomCode));
  });

  socket.on('host:add_time', ({ seconds }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.addTime(s.roomCode, Number(seconds) || 0));
  });

  socket.on('host:skip_phase', (payloadOrCb, maybeCb) => {
    const cb = typeof payloadOrCb === 'function' ? payloadOrCb : maybeCb;
    const expectedPhase = typeof payloadOrCb === 'object' ? payloadOrCb?.expectedPhase : undefined;
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.skipPhase(s.roomCode, expectedPhase));
  });

  socket.on('host:next_round', (cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.nextRound(s.roomCode));
  });

  socket.on('host:end_game', (cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'host') return cb?.({ ok: false, error: 'Host only' });
    cb?.(manager.endGame(s.roomCode));
  });

  // ---- Seller & Restaurant Gameplay ----
  socket.on('seller:buy_wholesale', ({ ingredient, qty }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'seller' || !s.teamId) return cb?.({ ok: false, error: 'Seller only' });
    cb?.(manager.buyWholesale(s.roomCode, s.teamId, ingredient, qty));
  });

  socket.on('seller:create_listing', (payload, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'seller' || !s.teamId) return cb?.({ ok: false, error: 'Seller only' });
    cb?.(manager.createListing(s.roomCode, s.teamId, payload));
  });

  socket.on('seller:cancel_listing', ({ listingId }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'seller' || !s.teamId) return cb?.({ ok: false, error: 'Seller only' });
    cb?.(manager.cancelListing(s.roomCode, s.teamId, listingId));
  });

  socket.on('restaurant:buy_listing', ({ listingId, qty }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'restaurant' || !s.teamId) return cb?.({ ok: false, error: 'Restaurant only' });
    cb?.(manager.buyListing(s.roomCode, s.teamId, listingId, qty));
  });

  socket.on('market:send_offer', ({ listingId, qty, proposedUnitPrice }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'restaurant' || !s.teamId) return cb?.({ ok: false, error: 'Restaurant only' });
    cb?.(manager.sendOffer(s.roomCode, s.teamId, listingId, qty, proposedUnitPrice));
  });

  socket.on('market:respond_offer', ({ offerId, action, counterUnitPrice }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || !s.teamId) return cb?.({ ok: false, error: 'Team required' });
    cb?.(manager.respondOffer(s.roomCode, s.teamId, offerId, action, counterUnitPrice));
  });

  socket.on('restaurant:cook_dish', ({ dishId }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'restaurant' || !s.teamId) return cb?.({ ok: false, error: 'Restaurant only' });
    cb?.(manager.cookDish(s.roomCode, s.teamId, dishId));
  });

  socket.on('restaurant:serve_dish', ({ cookedId, plating, askingPrice }, cb) => {
    const s = sessions.get(socket.id);
    if (!s || s.role !== 'restaurant' || !s.teamId) return cb?.({ ok: false, error: 'Restaurant only' });
    cb?.(manager.serveDish(s.roomCode, s.teamId, cookedId, plating, askingPrice));
  });

  socket.on('player:submit_survey', (payload, cb) => {
    const s = sessions.get(socket.id);
    if (!s || !s.teamId) return cb?.({ ok: false, error: 'Not in a room' });
    cb?.(manager.submitSurvey(s.roomCode, payload));
  });

  socket.on('disconnect', () => {
    sessions.delete(socket.id);
    manager.markDisconnected(socket.id);
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Market Frenzy server listening on http://localhost:${PORT} (LAN enabled on 0.0.0.0:${PORT})`);
});
