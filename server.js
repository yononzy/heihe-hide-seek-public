const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 4173);
const ROOT = __dirname;
const rooms = new Map();
const MAX_PLAYERS = 4;
const GAME_SECONDS = 120;

const buildings = [
  { id: 'main', x: 132, y: 98, w: 246, h: 128, doors: [{ x: 246, y: 215 }, { x: 270, y: 98 }], partitions: [{ x: 190, y: 118, w: 22, h: 76 }, { x: 302, y: 126, w: 18, h: 74 }] },
  { id: 'library', x: 462, y: 82, w: 264, h: 148, doors: [{ x: 584, y: 222 }, { x: 610, y: 82 }], partitions: [{ x: 520, y: 118, w: 24, h: 88 }, { x: 641, y: 104, w: 24, h: 92 }] },
  { id: 'lab', x: 820, y: 105, w: 230, h: 126, doors: [{ x: 917, y: 227 }, { x: 958, y: 105 }], partitions: [{ x: 870, y: 128, w: 22, h: 72 }, { x: 972, y: 122, w: 18, h: 82 }] },
  { id: 'gym', x: 102, y: 390, w: 250, h: 148, doors: [{ x: 216, y: 390 }, { x: 268, y: 538 }], partitions: [{ x: 166, y: 418, w: 80, h: 18 }, { x: 270, y: 468, w: 18, h: 52 }] },
  { id: 'canteen', x: 426, y: 405, w: 250, h: 126, doors: [{ x: 532, y: 405 }, { x: 596, y: 531 }], partitions: [{ x: 462, y: 442, w: 90, h: 18 }, { x: 598, y: 426, w: 18, h: 70 }] },
  { id: 'dorm', x: 752, y: 370, w: 298, h: 178, doors: [{ x: 892, y: 370 }, { x: 926, y: 548 }], partitions: [{ x: 800, y: 400, w: 18, h: 108 }, { x: 930, y: 418, w: 100, h: 18 }, { x: 862, y: 480, w: 18, h: 54 }] },
  { id: 'activity', x: 462, y: 270, w: 186, h: 86, doors: [{ x: 528, y: 270 }, { x: 576, y: 356 }], partitions: [{ x: 500, y: 292, w: 70, h: 14 }] }
];

function cleanRoom(input) {
  return String(input || 'HEIHE1').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'HEIHE1';
}
function cleanName(input) {
  return String(input || '').trim().replace(/[<>|;,]/g, '').slice(0, 12) || '玩家';
}
function id() { return crypto.randomBytes(5).toString('hex'); }
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function pointInRect(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
function pointNearDoor(p, b) { return b.doors.some(d => Math.hypot(p.x - d.x, p.y - d.y) < 34); }
function buildingAt(p) { return buildings.find(b => pointInRect(p, b)) || null; }
function orientation(a, b, c) { const v = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y); return Math.abs(v) < 0.0001 ? 0 : v > 0 ? 1 : 2; }
function onSegment(a, b, c) { return b.x <= Math.max(a.x, c.x) + 0.001 && b.x >= Math.min(a.x, c.x) - 0.001 && b.y <= Math.max(a.y, c.y) + 0.001 && b.y >= Math.min(a.y, c.y) - 0.001; }
function segmentsCross(a, b, c, d) {
  const o1 = orientation(a, b, c), o2 = orientation(a, b, d), o3 = orientation(c, d, a), o4 = orientation(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  return (o1 === 0 && onSegment(a, c, b)) || (o2 === 0 && onSegment(a, d, b)) || (o3 === 0 && onSegment(c, a, d)) || (o4 === 0 && onSegment(c, b, d));
}
function segmentHitsRect(a, b, r) {
  if (pointInRect(a, r) || pointInRect(b, r)) return true;
  const tl = { x: r.x, y: r.y }, tr = { x: r.x + r.w, y: r.y }, br = { x: r.x + r.w, y: r.y + r.h }, bl = { x: r.x, y: r.y + r.h };
  return segmentsCross(a, b, tl, tr) || segmentsCross(a, b, tr, br) || segmentsCross(a, b, br, bl) || segmentsCross(a, b, bl, tl);
}
function lineClear(a, b) {
  const ba = buildingAt(a), bb = buildingAt(b);
  if (ba && bb && ba.id === bb.id) return !ba.partitions.some(p => segmentHitsRect(a, b, p));
  if (ba || bb) return false;
  return !buildings.some(r => segmentHitsRect(a, b, r));
}
function canOccupy(from, to) {
  if (to.x < 34 || to.x > 1166 || to.y < 34 || to.y > 666) return false;
  for (const b of buildings) {
    const wasIn = pointInRect(from, b);
    const isIn = pointInRect(to, b);
    if (isIn && !wasIn && !pointNearDoor(to, b)) return false;
    if (wasIn && !isIn && !pointNearDoor(from, b)) return false;
  }
  return true;
}
function newRoom(code) {
  return { code, ownerId: null, phase: 'lobby', startedAt: null, winner: null, players: [], events: [{ seq: 1, text: '房间已创建，等待玩家加入', tone: 'info', at: Date.now() }], seq: 1 };
}
function getRoom(code) { if (!rooms.has(code)) rooms.set(code, newRoom(code)); return rooms.get(code); }
function addEvent(room, text, tone = 'info') {
  room.seq += 1;
  room.events.push({ seq: room.seq, text, tone, at: Date.now() });
  if (room.events.length > 30) room.events.shift();
}
function publicPlayer(p) {
  return { id: p.id, name: p.name, role: p.role, x: p.x, y: p.y, heading: p.heading, moving: p.moving, caught: p.caught, joinedAt: p.joinedAt, lastSeen: p.lastSeen };
}
function publicRoom(room) {
  const now = Date.now();
  let left = null;
  if (room.phase === 'running' && room.startedAt) left = Math.max(0, GAME_SECONDS - Math.floor((now - room.startedAt) / 1000));
  return { code: room.code, ownerId: room.ownerId, phase: room.phase, winner: room.winner, left, maxPlayers: MAX_PLAYERS, serverNow: now, players: room.players.map(publicPlayer), events: room.events };
}
function checkEnd(room) {
  if (room.phase !== 'running') return;
  if (room.players.length >= 2 && room.players.filter(p => p.role === 'hider' && !p.caught).length === 0) {
    room.phase = 'ended'; room.winner = 'seeker'; addEvent(room, '所有躲藏者都被发现了', 'good'); return;
  }
  if (room.startedAt && Date.now() - room.startedAt >= GAME_SECONDS * 1000) {
    room.phase = 'ended'; room.winner = 'hider'; addEvent(room, '时间到，躲藏者守住了校园', 'good');
  }
}
function checkCatch(room, seeker) {
  if (room.phase !== 'running' || seeker.role !== 'seeker') return;
  for (const target of room.players) {
    if (target.role !== 'hider' || target.caught) continue;
    if (dist(seeker, target) < 42 && lineClear(seeker, target)) {
      target.caught = true; target.moving = false;
      addEvent(room, `${target.name} 被 ${seeker.name} 找到了`, 'warn');
    }
  }
  checkEnd(room);
}
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try {
        if ((req.headers['content-type'] || '').includes('application/x-www-form-urlencoded')) return resolve(Object.fromEntries(new URLSearchParams(raw)));
        resolve(raw ? JSON.parse(raw) : {});
      } catch { reject(new Error('invalid body')); }
    });
    req.on('error', reject);
  });
}
function json(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(body);
}
function serveFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) return json(res, 404, { error: 'not found' });
    const ext = path.extname(file);
    const type = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'text/plain; charset=utf-8';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data);
  });
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type' }); return res.end(); }
    if (req.method === 'GET' && url.pathname === '/api/state') {
      const room = getRoom(cleanRoom(url.searchParams.get('room'))); checkEnd(room); return json(res, 200, publicRoom(room));
    }
    if (req.method === 'POST') {
      const body = await parseBody(req);
      const code = cleanRoom(body.room);
      const room = getRoom(code);
      if (url.pathname === '/api/join') {
        if (room.players.length >= MAX_PLAYERS) return json(res, 409, { error: '房间已满（最多4人）' });
        const player = { id: id(), name: cleanName(body.name), role: room.players.length === 0 ? 'seeker' : 'hider', x: room.players.length === 0 ? 600 : 140 + room.players.length * 86, y: room.players.length === 0 ? 332 : 620, heading: 0, moving: false, caught: false, joinedAt: Date.now(), lastSeen: Date.now() };
        room.players.push(player);
        if (!room.ownerId) room.ownerId = player.id;
        addEvent(room, `${player.name} 加入了房间`, 'info');
        return json(res, 200, { code, ownerId: room.ownerId, me: publicPlayer(player), room: publicRoom(room) });
      }
      const player = room.players.find(p => p.id === body.id);
      if (!player) return json(res, 404, { error: '玩家不在房间中' });
      player.lastSeen = Date.now();
      if (url.pathname === '/api/move') {
        const next = { x: clamp(Number(body.x) || player.x, 34, 1166), y: clamp(Number(body.y) || player.y, 34, 666) };
        if (!player.caught && canOccupy(player, next)) { player.x = next.x; player.y = next.y; }
        player.heading = Number(body.heading) || player.heading; player.moving = body.moving === true || body.moving === 'true' || body.moving === '1'; checkCatch(room, player);
        return json(res, 200, { ok: true });
      }
      if (url.pathname === '/api/tag') {
        checkCatch(room, player);
        return json(res, 200, publicRoom(room));
      }
      if (url.pathname === '/api/start') {
        if (room.ownerId !== player.id) return json(res, 403, { error: '只有房主可以开始游戏' });
        if (room.players.length < 2) return json(res, 400, { error: '至少需要2名玩家' });
        if (room.phase === 'lobby' || room.phase === 'ended') { room.phase = 'running'; room.winner = null; room.startedAt = Date.now(); room.players.forEach(p => { p.caught = false; }); addEvent(room, '游戏开始，搜捕者已出动', 'good'); }
        return json(res, 200, publicRoom(room));
      }
      if (url.pathname === '/api/leave') {
        room.players = room.players.filter(p => p.id !== player.id);
        if (room.ownerId === player.id) room.ownerId = room.players[0]?.id || null;
        addEvent(room, `${player.name} 离开了房间`, 'info');
        if (room.players.length === 0) rooms.delete(code); else if (room.phase === 'running' && room.players.length < 2) room.phase = 'lobby';
        return json(res, 200, { ok: true });
      }
    }
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) return serveFile(res, path.join(ROOT, 'index.html'));
    if (req.method === 'GET' && ['/client.js', '/style.css'].includes(url.pathname)) return serveFile(res, path.join(ROOT, url.pathname.slice(1)));
    if (req.method === 'GET' && url.pathname === '/health') return json(res, 200, { ok: true, rooms: rooms.size });
    return json(res, 404, { error: 'not found' });
  } catch (err) { json(res, 400, { error: err.message || 'bad request' }); }
});
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    room.players = room.players.filter(p => now - p.lastSeen < 15000);
    checkEnd(room);
    if (!room.players.length && now - (room.events.at(-1)?.at || now) > 60000) rooms.delete(code);
  }
}, 5000).unref();
server.listen(PORT, '0.0.0.0', () => console.log(`Heihe Hide & Seek running at http://127.0.0.1:${PORT}`));
