import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildPreview, getPreviewPng, injectPreviewHtml } from './preview.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.set('trust proxy', 1);
const httpServer = createServer(app);
const io = new Server(httpServer, { serveClient: false });

/* ------------------------------------------------------------------ */
/* In-memory squad rooms                                               */
/* ------------------------------------------------------------------ */

const GAME_IDS = new Set(['memory', 'math', 'focus', 'sequence', 'reaction', 'words']);
const DIFFICULTIES = new Set(['easy', 'normal', 'hard']);
const AVATAR_IDS = new Set(['fox', 'panda', 'octo', 'owl', 'frog', 'bee', 'unicorn', 'koala']);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SQUAD_GOAL = 5000;
const MAX_MEMBERS = 12;
const ROOM_TTL_MS = 30 * 60 * 1000;

/** @type {Map<string, any>} */
const rooms = new Map();
const channel = (code) => `room:${code}`;

function cleanText(value, maxLength, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

function cleanCode(value) {
  if (typeof value !== 'string') return '';
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function cleanPlayer(raw, fallbackId) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const id =
    typeof source.id === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(source.id) ? source.id : fallbackId;
  const name = cleanText(source.name, 18, 'Player');
  const avatar = AVATAR_IDS.has(source.avatar) ? source.avatar : 'fox';
  const level = Math.min(99, Math.max(1, Math.round(Number(source.level) || 1)));
  return { id, name, avatar, level };
}

function newCode() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    let code = '';
    for (let i = 0; i < 4; i += 1) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `S${Date.now().toString(36).toUpperCase().slice(-3)}`;
}

function publicRoom(room) {
  const members = [...room.members.values()]
    .sort((a, b) => Number(b.isHost) - Number(a.isHost) || a.joinedAt - b.joinedAt)
    .map((m) => ({
      id: m.id,
      name: m.name,
      avatar: m.avatar,
      level: m.level,
      connected: m.connected,
      isHost: m.isHost,
    }));

  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    selectedGameId: room.selectedGameId,
    selectedDifficulty: room.selectedDifficulty,
    goal: room.goal,
    createdAt: room.createdAt,
    members,
    round: room.round
      ? {
          id: room.round.id,
          gameId: room.round.gameId,
          difficulty: room.round.difficulty,
          seed: room.round.seed,
          startedAt: room.round.startedAt,
          status: room.round.status,
          roundNumber: room.round.roundNumber,
          scores: { ...room.round.scores },
          finishedAt: room.round.finishedAt,
          teamScore: room.round.teamScore,
        }
      : null,
    totalScore: room.totalScore,
    roundsPlayed: room.roundsPlayed,
  };
}

function emitRoom(room) {
  io.to(channel(room.code)).emit('room:update', publicRoom(room));
}

function connectedMembers(room) {
  return [...room.members.values()].filter((m) => m.connected);
}

function assignHost(room, preferId = null) {
  const target = preferId ? room.members.get(preferId) : null;
  if (target && target.connected) {
    for (const member of room.members.values()) member.isHost = false;
    target.isHost = true;
    room.hostId = target.id;
    return true;
  }
  const current = room.members.get(room.hostId);
  if (current && current.connected) {
    for (const member of room.members.values()) member.isHost = false;
    current.isHost = true;
    return true;
  }
  const pool = connectedMembers(room);
  const next = pool.sort((a, b) => a.joinedAt - b.joinedAt)[0];
  if (!next) return false;
  for (const member of room.members.values()) member.isHost = false;
  next.isHost = true;
  room.hostId = next.id;
  return true;
}

function sumScores(round) {
  return Object.values(round.scores).reduce((total, entry) => total + (Number(entry.score) || 0), 0);
}

function finalizeRound(room) {
  const round = room.round;
  if (!round || round.status !== 'playing') return;
  round.status = 'results';
  round.finishedAt = Date.now();
  round.teamScore = sumScores(round);
  room.totalScore += round.teamScore;
  room.roundsPlayed += 1;
}

/** End the round as soon as every connected member has sent a score. */
function maybeCompleteRound(room) {
  const round = room.round;
  if (!round || round.status !== 'playing') return;
  const online = connectedMembers(room);
  if (online.length === 0) return;
  const allDone = online.every((member) => Boolean(round.scores[member.id]));
  if (allDone) finalizeRound(room);
}

function ackError(ack, error) {
  if (typeof ack === 'function') ack({ ok: false, error });
}

function getSocketRoom(socket) {
  const code = socket.data.roomCode;
  if (!code) return null;
  const room = rooms.get(code);
  if (!room) return null;
  return room;
}

function getMember(socket, room) {
  return room.members.get(socket.data.memberId) || null;
}

function touch(room) {
  room.lastActive = Date.now();
}

/* ------------------------------------------------------------------ */
/* Socket handlers                                                     */
/* ------------------------------------------------------------------ */

function attachPlayer(socket, room, player) {
  const existing = room.members.get(player.id);
  if (existing) {
    if (existing.socketId && existing.socketId !== socket.id) {
      const oldSocket = io.sockets.sockets.get(existing.socketId);
      if (oldSocket) {
        oldSocket.leave(channel(room.code));
        oldSocket.data.roomCode = null;
      }
    }
    existing.connected = true;
    existing.socketId = socket.id;
    existing.name = player.name;
    existing.avatar = player.avatar;
    existing.level = player.level;
  } else {
    if (room.members.size >= MAX_MEMBERS) return false;
    room.members.set(player.id, {
      id: player.id,
      name: player.name,
      avatar: player.avatar,
      level: player.level,
      connected: true,
      socketId: socket.id,
      isHost: false,
      joinedAt: Date.now(),
    });
  }
  socket.join(channel(room.code));
  socket.data.roomCode = room.code;
  socket.data.memberId = player.id;
  assignHost(room);
  touch(room);
  return true;
}

io.on('connection', (socket) => {
  socket.on('room:create', (payload, ack) => {
    try {
      const data = payload && typeof payload === 'object' ? payload : {};
      const player = cleanPlayer(data.player, randomUUID());
      const teamName = cleanText(data.teamName, 26, `${player.name}'s squad`);
      const code = newCode();
      const room = {
        code,
        name: teamName,
        hostId: player.id,
        selectedGameId: 'memory',
        selectedDifficulty: 'normal',
        goal: SQUAD_GOAL,
        createdAt: Date.now(),
        lastActive: Date.now(),
        members: new Map(),
        round: null,
        totalScore: 0,
        roundsPlayed: 0,
      };
      rooms.set(code, room);
      attachPlayer(socket, room, player);
      assignHost(room, player.id);
      if (typeof ack === 'function') ack({ ok: true, room: publicRoom(room) });
      emitRoom(room);
    } catch (error) {
      console.error('room:create failed', error);
      ackError(ack, 'Could not create the squad. Try again.');
    }
  });

  socket.on('room:join', (payload, ack) => {
    try {
      const data = payload && typeof payload === 'object' ? payload : {};
      const code = cleanCode(data.code);
      const room = rooms.get(code);
      if (!room) {
        ackError(ack, 'Squad not found. Check the code and try again.');
        return;
      }
      const player = cleanPlayer(data.player, randomUUID());
      const existing = room.members.get(player.id);
      if (!existing && room.members.size >= MAX_MEMBERS) {
        ackError(ack, 'This squad is full. A squad can have up to 12 players.');
        return;
      }
      attachPlayer(socket, room, player);
      if (typeof ack === 'function') ack({ ok: true, room: publicRoom(room) });
      emitRoom(room);
    } catch (error) {
      console.error('room:join failed', error);
      ackError(ack, 'Could not join the squad. Try again.');
    }
  });

  socket.on('room:leave', (_payload, ack) => {
    try {
      const room = getSocketRoom(socket);
      const member = room ? getMember(socket, room) : null;
      if (!room || !member) {
        socket.data.roomCode = null;
        if (typeof ack === 'function') ack({ ok: true });
        return;
      }
      room.members.delete(member.id);
      if (room.round && room.round.status === 'playing') {
        delete room.round.scores[member.id];
      }
      socket.leave(channel(room.code));
      socket.data.roomCode = null;
      touch(room);

      if (room.members.size === 0) {
        rooms.delete(room.code);
      } else {
        if (room.hostId === member.id || member.isHost) {
          room.hostId = '';
          assignHost(room);
        }
        maybeCompleteRound(room);
        emitRoom(room);
      }
      if (typeof ack === 'function') ack({ ok: true });
    } catch (error) {
      console.error('room:leave failed', error);
      ackError(ack, 'Could not leave the squad.');
    }
  });

  socket.on('room:select-game', (payload, ack) => {
    const room = getSocketRoom(socket);
    const member = room ? getMember(socket, room) : null;
    if (!room || !member) return ackError(ack, 'You are not in a squad.');
    if (!member.isHost) return ackError(ack, 'Only the squad host can pick the game.');
    if (room.round && room.round.status === 'playing') return ackError(ack, 'A round is already in play.');
    const data = payload && typeof payload === 'object' ? payload : {};
    if (!GAME_IDS.has(data.gameId)) return ackError(ack, 'Unknown game.');
    room.selectedGameId = data.gameId;
    touch(room);
    if (typeof ack === 'function') ack({ ok: true });
    emitRoom(room);
  });

  socket.on('room:select-difficulty', (payload, ack) => {
    const room = getSocketRoom(socket);
    const member = room ? getMember(socket, room) : null;
    if (!room || !member) return ackError(ack, 'You are not in a squad.');
    if (!member.isHost) return ackError(ack, 'Only the squad host can pick the difficulty.');
    if (room.round && room.round.status === 'playing') return ackError(ack, 'A round is already in play.');
    const data = payload && typeof payload === 'object' ? payload : {};
    if (!DIFFICULTIES.has(data.difficulty)) return ackError(ack, 'Unknown difficulty.');
    room.selectedDifficulty = data.difficulty;
    touch(room);
    if (typeof ack === 'function') ack({ ok: true });
    emitRoom(room);
  });

  socket.on('round:start', (payload, ack) => {
    const room = getSocketRoom(socket);
    const member = room ? getMember(socket, room) : null;
    if (!room || !member) return ackError(ack, 'You are not in a squad.');
    if (!member.isHost) return ackError(ack, 'Only the squad host can start the round.');
    if (room.round && room.round.status === 'playing') return ackError(ack, 'A round is already in play.');
    const data = payload && typeof payload === 'object' ? payload : {};
    if (data.gameId && !GAME_IDS.has(data.gameId)) return ackError(ack, 'Unknown game.');
    if (data.difficulty && !DIFFICULTIES.has(data.difficulty)) return ackError(ack, 'Unknown difficulty.');
    const gameId = data.gameId || room.selectedGameId;
    const difficulty = data.difficulty || room.selectedDifficulty || 'normal';
    room.selectedGameId = gameId;
    room.selectedDifficulty = difficulty;
    room.round = {
      id: randomUUID(),
      gameId,
      difficulty,
      seed: Math.floor(Math.random() * 2_000_000_000) + 1,
      startedAt: Date.now(),
      status: 'playing',
      roundNumber: room.roundsPlayed + 1,
      scores: {},
    };
    touch(room);
    if (typeof ack === 'function') ack({ ok: true });
    emitRoom(room);
  });

  socket.on('round:submit', (payload, ack) => {
    const room = getSocketRoom(socket);
    const member = room ? getMember(socket, room) : null;
    if (!room || !member) return ackError(ack, 'You are not in a squad.');
    const round = room.round;
    const data = payload && typeof payload === 'object' ? payload : {};
    if (!round || round.id !== data.roundId) return ackError(ack, 'This round is no longer active.');
    if (round.status !== 'playing') {
      if (typeof ack === 'function') ack({ ok: true });
      return;
    }
    if (!round.scores[member.id]) {
      const score = Math.min(6000, Math.max(0, Math.round(Number(data.score) || 0)));
      const accuracy = Math.min(1, Math.max(0, Number(data.accuracy) || 0));
      round.scores[member.id] = { score, accuracy, finishedAt: Date.now() };
    }
    touch(room);
    maybeCompleteRound(room);
    if (typeof ack === 'function') ack({ ok: true });
    emitRoom(room);
  });

  socket.on('round:finish', (_payload, ack) => {
    const room = getSocketRoom(socket);
    const member = room ? getMember(socket, room) : null;
    if (!room || !member) return ackError(ack, 'You are not in a squad.');
    if (!member.isHost) return ackError(ack, 'Only the squad host can end the round.');
    const round = room.round;
    if (!round || round.status !== 'playing') return ackError(ack, 'There is no round in play.');
    if (Object.keys(round.scores).length === 0) return ackError(ack, 'No scores yet. Wait for one player to finish.');
    finalizeRound(room);
    touch(room);
    if (typeof ack === 'function') ack({ ok: true });
    emitRoom(room);
  });

  socket.on('round:reset', (_payload, ack) => {
    const room = getSocketRoom(socket);
    const member = room ? getMember(socket, room) : null;
    if (!room || !member) return ackError(ack, 'You are not in a squad.');
    if (!member.isHost) return ackError(ack, 'Only the squad host can return to the lobby.');
    if (room.round && room.round.status === 'playing') return ackError(ack, 'A round is already in play.');
    room.round = null;
    touch(room);
    if (typeof ack === 'function') ack({ ok: true });
    emitRoom(room);
  });

  socket.on('room:cheer', (payload) => {
    const room = getSocketRoom(socket);
    const member = room ? getMember(socket, room) : null;
    if (!room || !member) return;
    const data = payload && typeof payload === 'object' ? payload : {};
    const text = cleanText(data.text, 60);
    if (!text) return;
    io.to(channel(room.code)).emit('room:cheer', {
      id: randomUUID(),
      memberId: member.id,
      name: member.name,
      avatar: member.avatar,
      text,
      at: Date.now(),
    });
  });

  socket.on('disconnect', () => {
    const code = socket.data.roomCode;
    const memberId = socket.data.memberId;
    if (!code || !memberId) return;
    const room = rooms.get(code);
    if (!room) return;
    const member = room.members.get(memberId);
    if (!member || member.socketId !== socket.id) return;
    member.connected = false;
    member.socketId = null;
    touch(room);
    if (member.isHost) {
      room.hostId = '';
      assignHost(room);
    }
    maybeCompleteRound(room);
    emitRoom(room);
  });
});

/* Clear rooms that have been empty for a while. */
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const hasOnline = connectedMembers(room).length > 0;
    if (!hasOnline && now - room.lastActive > ROOM_TTL_MS) rooms.delete(code);
  }
}, 5 * 60 * 1000);
cleanupTimer.unref();

/* ------------------------------------------------------------------ */
/* HTTP + frontend                                                     */
/* ------------------------------------------------------------------ */

const previewOptions = { getRoom: (code) => rooms.get(code) };

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

app.get('/og.png', (req, res) => {
  try {
    const preview = buildPreview(req.query, previewOptions);
    const png = getPreviewPng(preview);
    res.set('Content-Type', 'image/png');
    res.set('Content-Length', String(png.length));
    res.set('Cache-Control', 'public, max-age=300, s-maxage=300');
    res.end(png);
  } catch (error) {
    console.error('Preview image failed', error);
    res.status(500).type('text/plain').send('Could not make the preview image.');
  }
});

if (isProd) {
  const dist = path.join(root, 'dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    console.error('dist/index.html is missing. Run "npm run build" first.');
    process.exit(1);
  }
  const indexTemplate = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  app.use(express.static(dist, { index: false }));
  app.get('*', (req, res) => {
    const preview = buildPreview(req.query, previewOptions);
    const origin = `${req.protocol}://${req.get('host')}`;
    const html = injectPreviewHtml(indexTemplate, preview, { origin, url: req.originalUrl });
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.set('Cache-Control', 'no-cache');
    res.send(html);
  });
} else {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    root,
    server: {
      middlewareMode: true,
      hmr: { server: httpServer },
    },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`BrainBrigade is running on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
});
