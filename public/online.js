// Online rooms layer. Sits on top of app.js and keeps the same UI and rules.
let pid = localStorage.getItem('ipl_pid');
if (!pid) localStorage.setItem('ipl_pid', pid = 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
const socket = io({ auth: { pid } });
const net = { joined: false, isHost: false, engine: false, room: null, lastSnap: '', lastLineup: '', seen: null };
const $ = id => document.getElementById(id);
const base = { startTimers, startAuctionFromLobby, initLobby };
const ROOM_URL = () => new URLSearchParams(location.search).get('room');
const RAW = new Map(RAW_PLAYERS.map(p => [p.id, p]));
const send = a => socket.emit('action', a);

/* ---------- Lobby: taken teams are blocked ---------- */
initLobby = function () {
  const seats = (net.room && net.room.seats) || {};
  if (seats[state.myTeam]) state.myTeam = (TEAMS.find(t => !seats[t.id]) || TEAMS[0]).id;
  base.initLobby();
  [...$('lobbyTeamGrid').children].forEach((el, i) => {
    const s = seats[TEAMS[i].id];
    if (!s) return;
    el.style.opacity = '.35'; el.style.pointerEvents = 'none';
    el.querySelector('.name').textContent = TEAMS[i].id + ' · ' + s.name;
  });
};

function peek(code) {
  socket.emit('peek', { code }, r => {
    if (r.error) return toast(r.error);
    net.room = r.room;
    if (r.mine) enter(code);            // returning browser: straight back in
    else initLobby();
  });
}
function goTo(code) { history.replaceState({}, '', '?room=' + code); location.reload(); }

function onJoined(r) {
  if (r.error) return toast(r.error);
  const first = !net.joined;
  Object.assign(net, { joined: true, isHost: r.isHost, room: r.room });
  state.myTeam = r.team; state.myName = r.name; state.roomCode = r.room.code;
  state.roomJoined = true;
  localStorage.setItem('ipl_name', r.name);
  history.replaceState({}, '', '?room=' + r.room.code);
  if (first) { preparePool(); populateSetFilter(); }
  $('lobbySection').classList.add('hidden');
  $('appHeader').classList.remove('hidden');
  ['headerRoomCode', 'sideRoomCode', 'waitRoomCode'].forEach(i => $(i).textContent = state.roomCode);
  $('headerUserPill').innerHTML = `${teamLogoHTML(r.team, 'sm')} <span>${r.name} (${r.isHost ? 'Host' : 'Player'})</span>`;
  applyRoom(r.room);
  if (r.snap && !r.isHost) applySnap(r.snap);
  else if (!r.snap) showWaiting();
}
function enter(code) {
  socket.emit('join', { code, team: state.myTeam, name: $('nicknameInput').value }, onJoined);
}
joinInvitedRoom = () => enter(ROOM_URL() || $('roomCodeInput').value.trim().toUpperCase());

createWaitingRoom = function () {
  const code = $('roomCodeInput').value.trim().toUpperCase();
  if (code) return goTo(code);
  state.timerDuration = Number($('initTimerSelect').value);
  $('timerSelect').value = String(state.timerDuration);
  socket.emit('create', { team: state.myTeam, name: $('nicknameInput').value,
    public: /public/i.test($('initPrivacySelect').value) }, onJoined);
};
function findPublicRoom() {
  socket.emit('find', { team: state.myTeam }, code =>
    code ? goTo(code) : toast('No public room is waiting. Create one.'));
}

let roomPoll = null;
function showPublicRooms() {
  const draw = () => {
    if (net.joined) return clearInterval(roomPoll);
    socket.emit('list', {}, list => {
      $('publicRooms').innerHTML = list.map(r => `<div class="trade-row" style="justify-content:space-between;">
        <span><strong>${r.host}'s room</strong> · ${r.code} · ${r.players}/10 managers · ${r.started ? 'In progress' : 'Waiting'}</span>
        <button class="btn btn-gold" style="padding:5px 12px;font-size:12px;" onclick="goTo('${r.code}')">Join</button></div>`).join('')
        || '<div class="trade-row">No public rooms right now. Create one with Room Access set to Public.</div>';
    });
  };
  clearInterval(roomPoll); draw(); roomPoll = setInterval(draw, 3000);
}

/* ---------- Waiting room ---------- */
function showWaiting() {
  ['auction', 'franchises', 'analyzer', 'fantasy', 'trade'].forEach(t => $('tab-' + t).classList.add('hidden'));
  $('waitingRoomSection').classList.remove('hidden');
}
renderWaitingSeats = function () {
  const seats = net.room.seats;
  $('waitingSeatsGrid').innerHTML = TEAMS.map(t => {
    const s = seats[t.id];
    const text = s ? `${s.name}${t.id === net.room.hostTeam ? ' (Host)' : ''}${s.online ? '' : ' - offline'}` : 'Open Seat';
    const kick = s && net.isHost && t.id !== state.myTeam
      ? `<button class="btn btn-danger" style="padding:2px 8px;font-size:10px;" onclick="kickTeam('${t.id}')">Kick</button>` : '';
    return `<div class="team-pick ${t.id === state.myTeam ? 'selected' : ''}">${teamLogoHTML(t.id, 'md')}
      <div class="name">${t.id}</div><div style="font-size:10px;color:var(--ink-muted);">${text}</div>${kick}</div>`;
  }).join('');
};
function applyRoom(room) {
  net.room = room;
  TEAMS.forEach(t => {          // show the manager's nickname beside the team everywhere
    const seat = room.seats[t.id];
    t.baseShort = t.baseShort || t.short; t.baseName = t.baseName || t.name;
    t.short = seat ? `${t.baseShort} (${seat.name})` : t.baseShort;
    t.name = seat ? `${t.baseName} (${seat.name})` : t.baseName;
  });
  if (net.joined && state.currentIndex >= 0) { renderLotStage(); refreshTrade(); }
  state.hostId = (net.isHost && !net.engine) ? '__mirror' : room.hostTeam;
  renderWaitingSeats(); syncHostPermissionUI();
}
startAuctionFromLobby = function () {
  if (!isHost()) return toast('Waiting for the host to start.');
  base.startAuctionFromLobby();
};
kickTeam = team => { if (isHost()) socket.emit('kick', { team }); };

/* ---------- Host engine and player mirrors ---------- */
startTimers = () => { if (net.engine) base.startTimers(); };

// AI only bids for teams with no human manager
scheduleAiBid = function () {
  clearTimeout(state.aiHandle);
  if (!net.engine || !$('aiToggle').checked || state.paused || state.auctionEnded) return;
  state.aiHandle = setTimeout(() => {
    const pl = state.pool[state.currentIndex];
    if (state.paused || state.auctionEnded || !pl || pl.status !== 'upcoming') return;
    const amt = state.currentBidL === 0 ? pl.baseL : state.currentBidL + nextIncrement(state.currentBidL);
    if (amt > pl.baseL * (pl.isMarquee ? 2.5 + Math.random() * 5 : 1.5 + Math.random() * 2.8)) return;
    const ok = TEAMS.filter(t => !net.room.seats[t.id] && t.id !== state.currentLeader && canTeamBid(t.id, pl, amt).ok);
    if (ok.length) placeBid(ok[Math.floor(Math.random() * ok.length)].id, amt);
  }, 1400 + Math.random() * 1900);
};

function snapshot() {
  const keys = ['currentIndex', 'currentBidL', 'currentLeader', 'clock', 'paused', 'timerDuration',
    'auctionEnded', 'setsCompleted', 'lastSetName', 'requestedUnsoldQueue', 'lineup', 'trades', 'notices', 'endedAt'];
  const s = Object.fromEntries(keys.map(k => [k, state[k]]));
  s.passed = [...state.passedTeams];
  s.ledger = state.ledger.slice(0, 20);
  s.soldHistory = state.soldHistory.slice(0, 10);
  s.chat = state.chatMessages.slice(-20);
  s.poolOrder = state.pool.map(p => p.id);
  s.pool = state.pool.map(p => [p.id, p.status, p.soldTo, p.soldL, p.requestedUnsold, [...p.skipVotes], p.set]);
  s.teams = Object.fromEntries(Object.entries(state.teams).map(([k, t]) => [k, { ...t, players: t.players.map(p => p.id) }]));
  return s;
}

function applySnap(s) {
  const mine = state.lineup[state.myTeam];
  const keys = ['currentIndex', 'currentBidL', 'currentLeader', 'clock', 'paused', 'timerDuration',
    'auctionEnded', 'setsCompleted', 'lastSetName', 'requestedUnsoldQueue', 'lineup', 'ledger', 'soldHistory', 'trades', 'notices', 'endedAt'];
  keys.forEach(k => state[k] = s[k]);
  if (net.seen !== null && Object.keys(mine).length) state.lineup[state.myTeam] = mine;
  state.chatMessages = s.chat;
  state.passedTeams = new Set(s.passed);
  const poolEntries = s.pool.map(([id, status, soldTo, soldL, requestedUnsold, votes, set]) => {
    const basePl = RAW.get(id) || { id, name: id, nat: 'IN', role: 'Batter', set: 'Batters', baseL: 30, isMarquee: false, stats: { matches:0,runs:0,avg:0,sr:0,catches:0,wickets:0,econ:0,dots:0,source:'IPL' } };
    return { ...basePl, set, status, soldTo, soldL, requestedUnsold, skipVotes: new Set(votes) };
  });
  if (Array.isArray(s.poolOrder) && s.poolOrder.length) {
    const byId = new Map(poolEntries.map(p => [p.id, p]));
    const ordered = s.poolOrder.map(id => byId.get(id)).filter(Boolean);
    const seen = new Set(ordered.map(p => p.id));
    poolEntries.forEach(p => { if (!seen.has(p.id)) ordered.push(p); });
    state.pool = ordered;
  } else {
    state.pool = poolEntries;
  }
  const byId = new Map(state.pool.map(p => [p.id, p]));
  state.teams = Object.fromEntries(Object.entries(s.teams).map(([k, t]) => [k, { ...t, players: t.players.map(i => byId.get(i)) }]));
  Object.keys(state.lineup[state.myTeam] || {}).forEach(i => {
    if (!state.teams[state.myTeam].players.some(p => p.id === i)) delete state.lineup[state.myTeam][i];
  });
  refreshTrade();
  $('timerSelect').value = String(s.timerDuration);
  const cdEl = $('clockDisplay');
  if (cdEl) cdEl.textContent = (typeof s.clock === 'number' ? s.clock : s.timerDuration) + 's';
  const banner = $('auctionStatusBanner');
  if (banner) {
    if (s.paused && !s.auctionEnded) {
      banner.classList.remove('hidden', 'resumed');
      banner.classList.add('paused');
      banner.textContent = 'Auction paused by host';
    } else {
      if (banner.classList.contains('paused')) {
        banner.classList.remove('paused');
        banner.classList.add('resumed');
        banner.textContent = 'Auction resumed';
        clearTimeout(window.__resumeBannerTimer);
        window.__resumeBannerTimer = setTimeout(() => {
          banner.classList.add('hidden');
          banner.classList.remove('resumed');
        }, 2500);
      } else if (!s.auctionEnded) {
        banner.classList.add('hidden');
        banner.classList.remove('paused', 'resumed');
      }
    }
  }
  const pauseBtn = $('pauseBtn');
  if (pauseBtn) pauseBtn.textContent = s.paused ? 'Resume' : 'Pause';

  if (s.currentIndex < 0) return showWaiting();
  const waiting = !$('waitingRoomSection').classList.contains('hidden');
  if (waiting || net.seen === null) switchTab('auction');
  if (net.set !== s.lastSetName) { net.set = s.lastSetName; $('setFilterSelect').value = net.set; renderPool(); }
  renderLotStage(); renderMyPurse();
  const sig = JSON.stringify([s.ledger, s.chat, s.pool, s.lineup, s.trades, s.teams]);
  if (sig !== net.seen) {
    const top = s.ledger.find(x => x.type === 'sold' || x.type === 'unsold');
    if (net.seen !== null && top && top.text !== net.lastResult) {
      top.type === 'sold' ? playSoldSound() : playUnsoldSound(); toast(top.text, top.type);
    }
    net.lastResult = top && top.text;
    net.seen = sig;
    renderLedger(); renderPool(); renderXiBuilder();
    const tab = document.querySelector('.tab-btn.active').dataset.tab;
    if (tab !== 'auction') switchTab(tab);
  }
  $('auctionEndedBanner').classList.toggle('hidden', !s.auctionEnded);
  syncHostPermissionUI();
}

// Runs in the host tab only: validates what players ask for
function handle(a) {
  const pl = state.pool[state.currentIndex];
  const live = pl && pl.status === 'upcoming' && !state.auctionEnded;
  if (a.type === 'bid' && live && !state.paused && a.lot === pl.id) {
    const amt = state.currentBidL === 0 ? pl.baseL : state.currentBidL + nextIncrement(state.currentBidL);
    if (a.amt <= amt && amt - a.amt <= 75 && state.currentLeader !== a.team && !state.passedTeams.has(a.team) &&
        canTeamBid(a.team, pl, amt).ok) { placeBid(a.team, amt); socket.emit('snap', snapshot()); }
  } else if (a.type === 'pass' && live && state.currentLeader !== a.team) {
    state.passedTeams.add(a.team);
  } else if (a.type === 'skip' && live && state.currentBidL === 0) {
    pl.skipVotes.has(a.team) ? pl.skipVotes.delete(a.team) : pl.skipVotes.add(a.team);
    renderLotStage();
    if (pl.skipVotes.size >= 10) finalizeLot();
  } else if (a.type === 'chat' && a.text) {
    state.chatMessages = [...state.chatMessages, { sys: false, author: `${a.name} (${a.team})`, text: a.text, from: a.team, n: Date.now() }].slice(-20);
    renderChat(); refreshTrade();
  } else if (a.type === 'trade') {
    handleTrade(a);
  } else if (a.type === 'unsold') {
    const p = state.pool.find(x => x.id === a.id);
    if (p && p.status === 'unsold' && !p.requestedUnsold) {
      p.requestedUnsold = true; state.requestedUnsoldQueue.push(p.id);
      addSystemMessage(`${a.name} requested ${p.name} back from unsold.`); renderPool();
    }
  } else if (a.type === 'lineup') {
    state.lineup[a.team] = a.map;
  }
}
// Every player action goes through the same path, host included
const act = a => net.engine ? handle({ ...a, team: state.myTeam, name: state.myName }) : send(a);

placeMyBid = function () {
  const pl = state.pool[state.currentIndex];
  if (!pl || state.auctionEnded) return;
  if (state.paused) return toast('Auction is paused.');
  const amt = state.currentBidL === 0 ? pl.baseL : state.currentBidL + nextIncrement(state.currentBidL);
  const check = canTeamBid(state.myTeam, pl, amt);
  if (!check.ok) return toast(check.reason);
  act({ type: 'bid', lot: pl.id, amt });
};
passCurrentPlayer = () => { act({ type: 'pass' }); if (net.engine) renderLotStage(); };
castSkipVote = () => act({ type: 'skip' });
requestUnsoldBack = id => act({ type: 'unsold', id });
sendChatMessage = function () {
  const text = $('chatInput').value.replace(/[<>&"'`]/g, '').trim();
  $('chatInput').value = '';
  if (text) act({ type: 'chat', text });
};
backToLobby = () => { location.href = location.pathname; };  // seat stays yours
startNewAuction = backToLobby;

setInterval(() => {
  if (!net.joined) return;
  if (net.engine) {
    const s = JSON.stringify(snapshot());
    if (s !== net.lastSnap) { net.lastSnap = s; socket.emit('snap', JSON.parse(s)); }
  } else {
    const map = JSON.stringify(state.lineup[state.myTeam]);
    if (map !== net.lastLineup) { net.lastLineup = map; send({ type: 'lineup', map: JSON.parse(map) }); }
  }
}, 250);

socket.on('engine', ({ on, snap }) => {
  net.engine = on; net.lastSnap = '';
  if (net.room) applyRoom(net.room);
  if (!on) { clearInterval(state.timerHandle); clearTimeout(state.aiHandle); return; }
  if (!snap) return;
  net.seen = null; applySnap(snap);                  // host came back: resume
  if (snap.currentIndex >= 0 && !snap.auctionEnded) {
    state.pool[state.currentIndex].status === 'upcoming' ? startTimers() : nextLot();
  }
});
socket.on('snap', s => { if (net.joined && !net.engine && s) { net.room = net.room || {}; applySnap(s); } });
socket.on('action', a => { if (net.engine) handle(a); });
socket.on('room', room => {
  if (net.joined) applyRoom(room); else { net.room = room; initLobby(); }
});
socket.on('kicked', () => { alert('The host removed you from this room.'); location.href = location.pathname; });
socket.on('connect', () => {
  if (net.joined) socket.emit('join', { code: state.roomCode }, onJoined);
  else if (ROOM_URL()) peek(ROOM_URL().toUpperCase());
});
socket.on('disconnect', () => {
  net.engine = false; clearInterval(state.timerHandle); clearTimeout(state.aiHandle);
  toast('Connection lost. Reconnecting...');
});

$('nicknameInput').value = localStorage.getItem('ipl_name') || '';
if (!ROOM_URL()) $('lobbySubmitBtn').insertAdjacentHTML('afterend',
  '<button class="btn btn-outline" style="width:100%;margin-top:8px;" onclick="showPublicRooms()">View Available Public Rooms</button><div id="publicRooms"></div>');
initLobby();


const _origTogglePause = window.togglePause;
window.togglePause = function() {
  if (!isHost()) return;
  if (typeof _origTogglePause === 'function') _origTogglePause();
  if (net.engine) {
    const s = snapshot();
    net.lastSnap = JSON.stringify(s);
    socket.emit('snap', JSON.parse(net.lastSnap));
  }
};
const _origChangeTimer = window.changeTimerSetting;
window.changeTimerSetting = function() {
  if (!isHost()) return;
  if (typeof _origChangeTimer === 'function') _origChangeTimer();
  if (net.engine) {
    const s = snapshot();
    net.lastSnap = JSON.stringify(s);
    socket.emit('snap', JSON.parse(net.lastSnap));
  }
};
const _origShuffleSet = window.shuffleCurrentSet;
window.shuffleCurrentSet = function() {
  if (!isHost()) return;
  if (typeof _origShuffleSet === 'function') _origShuffleSet();
  if (net.engine) {
    const s = snapshot();
    net.lastSnap = JSON.stringify(s);
    socket.emit('snap', JSON.parse(net.lastSnap));
  }
};
