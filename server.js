const path = require('path');
const express = require('express');
const app = express();
const http = require('http').createServer(app);
// compressed messages keep big auction updates small and quick
const io = require('socket.io')(http, { perMessageDeflate: { threshold: 1024 } });
app.use(express.static(path.join(__dirname, 'public')));

const TEAMS = ['CSK','MI','RCB','KKR','DC','PBKS','RR','SRH','GT','LSG'];
const rooms = new Map();
const clean = (s, n) => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, n);
const socketsOf = code => [...(io.sockets.adapter.rooms.get(code) || [])].map(id => io.sockets.sockets.get(id));
const teamOf = (room, pid) => TEAMS.find(t => room.seats[t] && room.seats[t].pid === pid);

// What browsers may see (player IDs stay on the server)
function view(room) {
  const online = new Set(socketsOf(room.code).map(s => s.data.pid));
  const seats = {};
  for (const [t, s] of Object.entries(room.seats)) seats[t] = { name: s.name, online: online.has(s.pid) };
  return { code: room.code, seats, hostTeam: teamOf(room, room.hostPid), started: room.started };
}
const update = room => io.to(room.code).emit('room', view(room));

// Exactly one host tab runs the auction clock
function announce(room, text) {
  io.to(room.code).emit('notice', text);
  if (room.engine) io.to(room.engine).emit('action', { type: 'system', text });
}
function handover(room) {          // give host control to another online manager
  const next = socketsOf(room.code).find(s => s.data.pid !== room.hostPid && teamOf(room, s.data.pid));
  if (!next) return;
  if (room.engine) io.to(room.engine).emit('engine', { on: false });
  room.engine = null;
  room.hostPid = next.data.pid;
  room.goneAt = 0;
  update(room);
  setEngine(room, next);
  const team = teamOf(room, next.data.pid);
  announce(room, `${team} (${room.seats[team].name}) is now the host`);
}
setInterval(() => rooms.forEach(room => {
  const now = Date.now();
  if (!socketsOf(room.code).some(s => s.data.pid === room.hostPid)) {
    room.goneAt = room.goneAt || now;
    // quick during an auction; patient in the waiting room so the host can go and share the code
    if (now - room.goneAt >= (room.started ? 2000 : 30000)) handover(room);
  } else {
    room.goneAt = 0;
    const s = room.snap;           // host still connected but its clock has frozen
    if (room.started && s && !s.paused && !s.auctionEnded && now - room.snapAt > 6000) handover(room);
  }
}), 1000);

function setEngine(room, socket) {
  room.snapAt = Date.now();
  if (room.engine && room.engine !== socket.id) io.to(room.engine).emit('engine', { on: false });
  room.engine = socket.id;
  socket.emit('engine', { on: true, snap: room.snap });
}

function seat(socket, room, team, name, reply) {
  const pid = socket.data.pid;
  if (room.banned.has(pid)) return reply({ error: 'The host removed you from this room.' });
  let mine = teamOf(room, pid);          // same browser always gets the same team
  const isNew = !mine;
  if (!mine) {
    if (!TEAMS.includes(team)) return reply({ error: 'Choose a team.' });
    if (room.seats[team]) return reply({ error: 'That team is already taken.' });
    if (!clean(name, 20)) return reply({ error: 'Enter your nickname.' });
    room.seats[team] = { pid, name: clean(name, 20) };
    mine = team;
  }
  socket.data.code = room.code;
  socket.join(room.code);
  reply({ team: mine, name: room.seats[mine].name, isHost: room.hostPid === pid,
          room: view(room), snap: room.snap });
  if (room.hostPid === pid) setEngine(room, socket);
  update(room);
  if (isNew) announce(room, `${mine} (${room.seats[mine].name}) joined the auction`);
}

io.on('connection', socket => {
  socket.data.pid = clean(socket.handshake.auth.pid, 64) || socket.id;
  let count = 0, since = Date.now();          // ignore floods from one connection
  socket.use((packet, next) => {
    if (Date.now() - since > 1000) { since = Date.now(); count = 0; }
    if (++count <= 60) next();
  });
  const current = () => rooms.get(socket.data.code);
  const on = (ev, fn) => socket.on(ev, (data, reply) =>
    fn(data || {}, typeof reply === 'function' ? reply : () => {}));

  on('create', (d, reply) => {
    let code;
    do code = Math.random().toString(36).slice(2, 8).toUpperCase(); while (rooms.has(code));
    const room = { code, hostPid: socket.data.pid, public: d.public === true,
      seats: {}, banned: new Set(), snap: null, started: false, touched: Date.now() };
    rooms.set(code, room);
    seat(socket, room, d.team, d.name, r => { if (r.error) rooms.delete(code); reply(r); });
  });

  on('peek', (d, reply) => {
    const room = rooms.get(clean(d.code, 8).toUpperCase());
    if (!room) return reply({ error: 'Room not found. Check the code.' });
    socket.join(room.code);             // watch seats fill up live
    reply({ room: view(room), mine: teamOf(room, socket.data.pid) });
  });

  on('join', (d, reply) => {
    const room = rooms.get(clean(d.code, 8).toUpperCase());
    if (!room) return reply({ error: 'Room not found. Check the code.' });
    seat(socket, room, d.team, d.name, reply);
  });

  on('watch', (d, reply) => {        // spectators get updates but hold no seat
    const room = rooms.get(clean(d.code, 8).toUpperCase());
    if (!room) return reply({ error: 'Room not found.' });
    if (room.banned.has(socket.data.pid)) return reply({ error: 'The host removed you from this room.' });
    socket.data.code = room.code;
    socket.join(room.code);
    reply({ room: view(room), snap: room.snap });
  });

  on('list', (d, reply) => {
    reply([...rooms.values()].filter(r => r.public && socketsOf(r.code).length).map(r => {
      const host = TEAMS.map(t => r.seats[t]).find(s => s && s.pid === r.hostPid);
      return { code: r.code, host: host ? host.name : 'Host', players: Object.keys(r.seats).length,
        started: r.started, banned: r.banned.has(socket.data.pid) };
    }).filter(r => !r.banned));
  });

  on('find', (d, reply) => {
    const open = [...rooms.values()].find(r => r.public && !r.started &&
      !r.seats[d.team] && socketsOf(r.code).length);
    reply(open ? open.code : null);
  });

  on('snap', snap => {
    const room = current();
    if (!room || room.engine !== socket.id) return;
    room.snap = snap; room.touched = room.snapAt = Date.now();
    const started = snap.currentIndex >= 0;
    socket.to(room.code).emit('snap', snap);
    if (started !== room.started) { room.started = started; update(room); }
  });

  on('action', a => {
    const room = current();
    const team = room && teamOf(room, socket.data.pid);
    if (!team || a.type === 'system') return;
    if (a.type === 'chat') a.text = clean(a.text, 200);
    io.to(room.engine).emit('action', { ...a, team, name: room.seats[team].name });
  });

  on('kick', d => {
    const room = current();
    if (!room || room.hostPid !== socket.data.pid) return;
    const s = room.seats[d.team];
    if (!s || s.pid === room.hostPid) return;
    delete room.seats[d.team];
    room.banned.add(s.pid);
    socketsOf(room.code).filter(x => x.data.pid === s.pid).forEach(x => {
      x.emit('kicked'); x.leave(room.code); x.data.code = null;
    });
    update(room);
  });

  socket.on('disconnect', () => {       // seat stays reserved for this browser
    const room = current();
    if (!room) return;
    if (room.engine === socket.id) {
      room.engine = null;
      const other = socketsOf(room.code).find(s => s.data.pid === room.hostPid);
      if (other) setEngine(room, other);
    }
    update(room);
  });
});

setInterval(() => rooms.forEach((r, code) => {
  if (!socketsOf(code).length && Date.now() - r.touched > 6 * 3600e3) rooms.delete(code);
}), 600e3);

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => console.log('Running on http://localhost:' + PORT));
