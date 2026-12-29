(() => {
const KEY = 'ipl_rooms';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const store = list => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 8))); } catch {} };

// remember every room played or watched, with its latest result
setInterval(() => {
  if (!net.joined || net.saved) return;
  const old = load().find(r => r.code === state.roomCode);
  const snap = state.currentIndex >= 0 ? snapshot() : old?.snap;
  store([{ code: state.roomCode, team: state.myTeam, watched: !!net.spectator, at: old?.at || Date.now(), ended: state.auctionEnded, snap },
    ...load().filter(r => r.code !== state.roomCode)]);
}, 3000);

function watch(code) {
  socket.emit('watch', { code }, r => {
    if (r.error) return toast(r.error);
    const name = localStorage.getItem('ipl_name') || '';
    net.spectator = true;
    document.body.classList.add('spectator');
    onJoined({ team: r.room.hostTeam || 'CSK', name: 'Spectator', isHost: false, room: r.room, snap: r.snap });
    localStorage.setItem('ipl_name', name);
    $('headerUserPill').textContent = 'Watching';
  });
}
// a full room (10 teams) opens as spectator
const peekSeat = peek;
peek = function (code) {
  socket.emit('peek', { code }, r => {
    if (!r.error && !r.mine && Object.keys(r.room.seats).length >= 10) return watch(code);
    peekSeat(code);
  });
};
socket.off('connect');
socket.on('connect', () => {
  if (net.spectator) watch(state.roomCode);
  else if (net.joined && !net.saved) socket.emit('join', { code: state.roomCode }, onJoined);
  else if (ROOM_URL()) peek(ROOM_URL().toUpperCase());
});

if (socket.connected && ROOM_URL() && !net.joined) peek(ROOM_URL().toUpperCase());   // already connected before this file loaded
// room no longer on the server: show the copy saved on this device
function openSaved(rec) {
  Object.assign(net, { joined: true, saved: true });
  document.body.classList.add('spectator');
  state.myTeam = rec.team; state.roomCode = rec.code;
  preparePool(); populateSetFilter();
  $('lobbySection').classList.add('hidden');
  $('appHeader').classList.remove('hidden');
  $('headerRoomCode').textContent = rec.code;
  $('headerUserPill').textContent = 'Saved result';
  applySnap(rec.snap);
  switchTab('analyzer');
}
function openRoom(rec) {
  socket.emit('peek', { code: rec.code }, r => {
    if (!r.error) return rec.watched && !r.mine ? (location.href = '?room=' + rec.code) : goTo(rec.code);
    rec.snap ? openSaved(rec) : toast('That room closed before the auction started.');
  });
}

if (!ROOM_URL() && load().length) {
  const box = document.createElement('div');
  box.innerHTML = '<div class="feed-section-label" style="margin-top:14px">My Previous Rooms</div>';
  load().forEach(rec => {
    const b = document.createElement('button');
    b.className = 'btn btn-outline'; b.style.cssText = 'width:100%;margin-top:6px';
    b.textContent = `${rec.code} · ${rec.watched ? 'Watched' : rec.team} · ${new Date(rec.at).toLocaleDateString()}${rec.ended ? ' · Ended' : ''}`;
    b.onclick = () => openRoom(rec);
    box.append(b);
  });
  $('publicRooms').after(box);
}
})();
