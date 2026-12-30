(() => {
const q = s => document.querySelector(s);
[...document.querySelectorAll('header button')].find(b => b.textContent === 'Up Next').id = 'upNextBtn';

/* ---- no auction controls until the auction starts ---- */
setInterval(() => document.body.classList.toggle('prestart', net.joined && !net.saved && state.currentIndex < 0), 150);

/* ---- host can move to another manager ---- */
const roomIn = applyRoom;
applyRoom = function (room) {
  const host = room.hostTeam === state.myTeam;
  if (net.joined && !net.spectator && host !== net.isHost) {
    net.isHost = host;
    $('headerUserPill').innerHTML = `${teamLogoHTML(state.myTeam, 'sm')} <span>${state.myName} (${host ? 'Host' : 'Player'})</span>`;
    if (host) toast('You are now the host.');
  }
  roomIn(room);
};
const snapOut = snapshot;
snapshot = function () { return { ...snapOut(), ai: $('aiToggle').checked }; };
socket.on('engine', ({ on, snap }) => { if (on && snap && typeof snap.ai === 'boolean') $('aiToggle').checked = snap.ai; });

/* ---- join and host messages ---- */
socket.on('notice', text => toast(text));
const handleIn = handle;
handle = function (a) {
  if (a.type !== 'system') return handleIn(a);
  state.chatMessages = [...state.chatMessages, { sys: true, kind: 'resumed-msg', author: 'Room', text: a.text, n: Date.now() }].slice(-20);
  renderChat();
};

/* ---- lineup survives a refresh ---- */
let restored = '', saved = '';
setInterval(() => {
  if (!net.joined || net.spectator || net.saved || state.currentIndex < 0) return;
  const key = `ipl_xi_${state.roomCode}_${state.myTeam}`;
  try {
    if (restored !== key) {
      const old = JSON.parse(localStorage.getItem(key));
      if (old) {
        const own = new Set(state.teams[state.myTeam].players.map(p => p.id));
        state.lineup[state.myTeam] = Object.fromEntries(Object.entries(old).filter(([id]) => own.has(id)));
        renderXiBuilder();
      }
      restored = key;
    }
    const now = JSON.stringify(state.lineup[state.myTeam] || {});
    if (now !== saved) localStorage.setItem(key, saved = now);
  } catch {}
}, 200);

/* ---- dropdowns close after choosing or tapping outside ---- */
addEventListener('click', e => {
  const path = e.composedPath().filter(n => n.matches);
  const inside = sel => path.some(n => n.matches(sel));
  const themes = q('#themePanelBody');
  if (!themes.classList.contains('collapsed') && (inside('.theme-chip, .team-chip') || !inside('.floating-controls'))) {
    setTimeout(() => { themes.classList.add('collapsed'); q('#themeDrawerArrow').innerHTML = '&#9652;'; });
  }
  if (!inside('#poolCard, #upNextBtn, #statsModal')) q('#poolCard').classList.remove('open');
  document.querySelectorAll('details.lineup-dd[open]').forEach(d => { if (!path.includes(d)) d.open = false; });
}, true);

/* ---- lobby: Create Room or Join with Code ---- */
if (ROOM_URL()) return;
let mode = 'create';
const code = $('roomCodeInput'), label = code.previousElementSibling, submit = $('lobbySubmitBtn');
label.textContent = 'Room Code';
code.placeholder = 'ENTER CODE';
code.maxLength = 6;
code.autocomplete = 'off';
const tabs = document.createElement('div');
tabs.className = 'mode-tabs';
tabs.innerHTML = '<button type="button" data-m="create">Create Room</button><button type="button" data-m="join">Join with Code</button>';
$('lobbyCardTitle').after(tabs);
const publicBtn = q('[onclick="showPublicRooms()"]');
function apply() {
  const join = mode === 'join';
  tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
  submit.closest('.card').classList.toggle('join-mode', join);
  $('lobbyCardTitle').textContent = join ? 'Join a Room' : 'Create a Room';
  submit.textContent = join ? 'Join Room' : 'Create Room & Wait for Players';
  [label, code, publicBtn, $('publicRooms')].forEach(el => el && el.classList.toggle('hidden', !join));
}
const lobby = initLobby;
initLobby = function () { lobby(); apply(); };
tabs.onclick = e => {
  if (!e.target.dataset.m) return;
  mode = e.target.dataset.m;
  code.value = ''; net.room = null;
  initLobby();
};
code.oninput = () => {          // show which teams are taken as soon as the code is complete
  code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.value.length === 6) socket.emit('peek', { code: code.value }, r => {
    if (r.error) return toast(r.error);
    net.room = r.room; initLobby();
  });
};
const create = createWaitingRoom;
createWaitingRoom = function () {
  if (mode === 'create') { code.value = ''; return create(); }
  const c = code.value.trim();
  if (c.length !== 6) return toast('Enter the 6-letter room code.');
  socket.emit('peek', { code: c }, r => {
    if (r.error) return toast(r.error);
    if (r.mine || Object.keys(r.room.seats).length >= 10) return goTo(c);
    enter(c);
  });
};
apply();
})();
