const AUCTION_SET_ORDER = ['Marquee 1', 'Marquee 2', 'Marquee 3', 'Marquee 4', 'Marquee 5', 'Marquee 6', 'Batters', 'Bowlers 1', 'Bowlers 2', 'All-rounders', 'Wicketkeepers'];
// Marquee groups are numbered in auction order (players in each group are unchanged)
const SET_LABEL = { 'Marquee 6': 'Marquee 2', 'Marquee 5': 'Marquee 3', 'Marquee 2': 'Marquee 4', 'Marquee 3': 'Marquee 5', 'Marquee 4': 'Marquee 6' };
// IPL Auction | Created by Gnaaneswaran
// Optional: Paste your free Google Firebase Spark Plan config here for live multi-device sync
const FIREBASE_CONFIG = {
  // apiKey: "YOUR_KEY",
  // authDomain: "YOUR_PROJECT.firebaseapp.com",
  // databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  // projectId: "YOUR_PROJECT"
};

const TEAMS = [
  { id: 'CSK', name: 'Chennai Super Kings', short: 'Chennai', color: '#F9CD05', logo: 'https://upload.wikimedia.org/wikipedia/en/2/2b/Chennai_Super_Kings_Logo.svg' },
  { id: 'MI',  name: 'Mumbai Indians', short: 'Mumbai', color: '#004BA0', logo: 'https://upload.wikimedia.org/wikipedia/en/c/cd/Mumbai_Indians_Logo.svg' },
  { id: 'RCB', name: 'Royal Challengers Bengaluru', short: 'Bengaluru', color: '#141416', logo: 'https://thumb.wikimedia.org/wikipedia/en/thumb/d/d4/Royal_Challengers_Bengaluru_Logo.svg/960px-Royal_Challengers_Bengaluru_Logo.svg.png' },
  { id: 'KKR', name: 'Kolkata Knight Riders', short: 'Kolkata', color: '#3A225D', logo: 'https://upload.wikimedia.org/wikipedia/en/4/4c/Kolkata_Knight_Riders_Logo.svg' },
  { id: 'DC',  name: 'Delhi Capitals', short: 'Delhi', color: '#17479E', logo: 'https://upload.wikimedia.org/wikipedia/en/2/2f/Delhi_Capitals.svg' },
  { id: 'PBKS',name: 'Punjab Kings', short: 'Punjab', color: '#DD1F2D', logo: 'https://upload.wikimedia.org/wikipedia/en/d/d4/Punjab_Kings_Logo.svg' },
  { id: 'RR', name: 'Rajasthan Royals', short: 'Rajasthan', color: '#1E296B', logo: 'https://thumb.wikimedia.org/wikipedia/en/thumb/5/5c/This_is_the_logo_for_Rajasthan_Royals%2C_a_cricket_team_playing_in_the_Indian_Premier_League_%28IPL%29.svg/960px-This_is_the_logo_for_Rajasthan_Royals%2C_a_cricket_team_playing_in_the_Indian_Premier_League_%28IPL%29.svg.png' },
  { id: 'SRH', name: 'Sunrisers Hyderabad', short: 'Hyderabad', color: '#F7A721', logo: 'https://upload.wikimedia.org/wikipedia/en/5/51/Sunrisers_Hyderabad_Logo.svg' },
  { id: 'GT',  name: 'Gujarat Titans', short: 'Gujarat', color: '#1B2133', logo: 'https://upload.wikimedia.org/wikipedia/en/0/09/Gujarat_Titans_Logo.svg' },
  { id: 'LSG', name: 'Lucknow Super Giants', short: 'Lucknow', color: '#0B3B8C', logo: 'https://thumb.wikimedia.org/wikipedia/en/thumb/3/34/Lucknow_Super_Giants_Logo.svg/1280px-Lucknow_Super_Giants_Logo.svg.png' }
];


function flagHTML(nat) {
  if (nat === 'IN') {
    return `<img class="flag-img" src="https://thumb.wikimedia.org/wikipedia/en/thumb/4/41/Flag_of_India.svg/1280px-Flag_of_India.svg.png" alt="IN" title="India" onerror="this.outerHTML='<span class=\'flag-ring in\'>IN</span>'">`;
  }
  return `<span class="flag-ring os" title="Overseas">OS</span>`;
}

function customCrestSVG(teamId) {
  const t = TEAMS.find(x => x.id === teamId) || TEAMS[0];
  return encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${t.color}"/><text x="32" y="39" font-family="Inter,sans-serif" font-weight="800" font-size="19" fill="#fff" text-anchor="middle">${t.id}</text></svg>`);
}

function teamLogoHTML(teamId, size = 'md') {
  const t = TEAMS.find(x => x.id === teamId) || TEAMS[0];
  return `<span class="team-logo ${size}" title="${t.name}"><img src="${t.logo}" alt="${t.id}" loading="lazy" onerror="this.onerror=null;this.src='data:image/svg+xml,${customCrestSVG(t.id)}'"></span>`;
}

function newRoomCode() {
  return 'IPL' + Math.random().toString(36).substring(2, 5).toUpperCase();
}

let state = {
  myName: '', myTeam: 'CSK',
  roomCode: new URLSearchParams(window.location.search).get('room') || newRoomCode(),
  roomMode: 'private', timerDuration: 10, clock: 10,
  paused: false, soundOn: true,
  pool: [], currentIndex: -1, currentBidL: 0, currentLeader: null,
  timerHandle: null, aiHandle: null, ledger: [],
  setsCompleted: 0, lastSetName: '', requestedUnsoldQueue: [],
  auctionEnded: false, poolTab: 'upcoming', teams: {}, lineup: {},
  hostId: 'CSK', originalHostId: 'CSK', hostDisconnected: false,
  passedTeams: new Set(), kickedTeams: new Set(), roomJoined: false, chatMessages: [], soldHistory: [], seatOwners: {}, mySeatToken: (localStorage.getItem('ipl_seat_token') || ('tok_' + Math.random().toString(36).slice(2,10)))
};

function resetTeams() {
  TEAMS.forEach(t => {
    state.teams[t.id] = { id: t.id, purseL: 12000, marqueeSpentL: 0, nonMarqueeSpentL: 0, tier20to30: 0, tier15to20: 0, overseas: 0, players: [] };
    state.lineup[t.id] = {};
  });
}
resetTeams();

let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
function playSoldSound() {
  if (!state.soundOn) return;
  try {
    ensureAudio();
    const now = audioCtx.currentTime;
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = i === 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now + i * 0.14); osc.stop(now + 2.0);
    });
  } catch (e) {}
}

function playTickSound(urgent) {
  if (!state.soundOn) return;
  try {
    ensureAudio();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 1080 : 760, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(urgent ? 0.12 : 0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.08);
  } catch (e) {}
}

function playUnsoldSound() {
  if (!state.soundOn) return;
  try {
    ensureAudio();
    const now = audioCtx.currentTime;
    [311.13, 277.18, 233.08].forEach((freq, i) => {
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), filter = audioCtx.createBiquadFilter();
      osc.type = 'sawtooth'; filter.type = 'lowpass'; filter.frequency.value = 600;
      osc.frequency.setValueAtTime(freq, now + i * 0.32);
      gain.gain.setValueAtTime(0.001, now + i * 0.32);
      gain.gain.linearRampToValueAtTime(0.14, now + i * 0.32 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
      osc.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now + i * 0.32); osc.stop(now + 2.0);
    });
  } catch (e) {}
}
function toggleSound() {
  state.soundOn = !state.soundOn;
  document.getElementById('soundToggleBtn').textContent = state.soundOn ? 'Sound: On' : 'Sound: Off';
}
function toggleThemeDrawer() {
  const body = document.getElementById('themePanelBody');
  const arrow = document.getElementById('themeDrawerArrow');
  if (!body) return;
  const isCollapsed = body.classList.toggle('collapsed');
  if (arrow) arrow.innerHTML = isCollapsed ? '&#9652;' : '&#9662;';
}
function setTheme(mode) {
  document.body.setAttribute('data-theme', mode);
  document.querySelectorAll('.theme-chip, .team-chip').forEach(c => c.classList.toggle('active', c.dataset.themeOpt === mode));
}
function toast(msg, kind) {
  const w = document.getElementById('toastWrap');
  const el = document.createElement('div');
  const cls = kind || (/SOLD/i.test(msg) && !/UNSOLD/i.test(msg) ? 'sold' : (/UNSOLD/i.test(msg) ? 'unsold' : ''));
  el.className = 'toast ' + cls;
  el.textContent = msg;
  w.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function getInviteUrl() {
  return `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(state.roomCode)}`;
}
function openInviteModal() {
  document.getElementById('modalRoomCode').textContent = state.roomCode;
  document.getElementById('inviteLinkInput').value = getInviteUrl();
  document.getElementById('inviteModal').classList.remove('hidden');
}
function copyInviteLink() {
  const url = getInviteUrl();
  navigator.clipboard?.writeText(url).then(() => toast('Invite link copied!')).catch(() => toast(url));
}
function shareWhatsApp() {
  const text = `Join my IPL Auction room (${state.roomCode}): ${getInviteUrl()}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
}


function initLobby() {
  document.getElementById('lobbyPoolCount').textContent = RAW_PLAYERS.length;
  const rcIn = document.getElementById('roomCodeInput');
  const invitedRoom = new URLSearchParams(window.location.search).get('room');
  if (rcIn && invitedRoom) {
    rcIn.value = state.roomCode;
    rcIn.readOnly = true;
    const hs = document.getElementById('hostRoomSettings');
    const gb = document.getElementById('guestInviteBanner');
    const t = document.getElementById('lobbyCardTitle');
    const b = document.getElementById('lobbySubmitBtn');
    if (hs) hs.classList.add('hidden');
    if (gb) gb.classList.remove('hidden');
    if (t) t.textContent = 'Join Auction Room';
    if (b) {
      b.textContent = 'Join Room';
      b.setAttribute('onclick', 'joinInvitedRoom()');
    }
  }
  document.getElementById('lobbyTeamGrid').innerHTML = TEAMS.map(t => `
    <div class="team-pick ${t.id === state.myTeam ? 'selected' : ''}" onclick="selectLobbyTeam('${t.id}')">
      ${teamLogoHTML(t.id, 'md')}
      <div class="name">${t.id}</div>
    </div>
  `).join('');
}
function selectLobbyTeam(id) { state.myTeam = id; initLobby(); }
function isHost() { return state.hostId === state.myTeam; }
function syncHostPermissionUI() {
  const host = isHost() && !state.auctionEnded;
  document.querySelectorAll('.host-only').forEach(el => el.disabled = !host);
}

function createWaitingRoom() {
  const nm = document.getElementById('nicknameInput').value.trim() || state.myName;
  if (!nm) { toast('Please enter your manager nickname.'); return; }
  localStorage.setItem('ipl_seat_token', state.mySeatToken);
  if (state.kickedTeams.has(state.myTeam)) { toast('This franchise was removed by the host.'); return; }
  const owner = state.seatOwners[state.myTeam];
  if (owner && owner !== state.mySeatToken) { toast('That franchise is currently claimed by another player.'); return; }
  state.seatOwners[state.myTeam] = state.mySeatToken;
  const customCode = document.getElementById('roomCodeInput').value.trim().toUpperCase();
  if (!state.roomJoined && customCode) state.roomCode = customCode;
  state.myName = nm;
  state.timerDuration = Number(document.getElementById('initTimerSelect').value);
  state.roomMode = document.getElementById('initPrivacySelect').value;
  document.getElementById('timerSelect').value = String(state.timerDuration);
  if (!state.roomJoined) {
    state.hostId = state.myTeam; state.originalHostId = state.myTeam; state.seatOwners[state.myTeam] = state.mySeatToken; state.roomJoined = true;
    preparePool(); populateSetFilter();
  }
  document.getElementById('lobbySection').classList.add('hidden');
  document.getElementById('waitingRoomSection').classList.add('hidden');
  document.getElementById('appHeader').classList.remove('hidden');
  document.getElementById('headerRoomCode').textContent = state.roomCode;
  document.getElementById('sideRoomCode').textContent = state.roomCode;
  document.getElementById('waitRoomCode').textContent = state.roomCode;
  document.getElementById('headerUserPill').innerHTML = `${teamLogoHTML(state.myTeam, 'sm')} <span>${state.myName}${isHost() ? ' (Host)' : ''}</span>`;
  renderWaitingSeats();
  syncHostPermissionUI();
  ['auction','franchises','analyzer','fantasy','trade'].forEach(t => document.getElementById('tab-' + t).classList.add('hidden'));
  document.getElementById('waitingRoomSection').classList.remove('hidden');
}

function renderWaitingSeats() {
  document.getElementById('waitingSeatsGrid').innerHTML = TEAMS.map(t => {
    const isMe = t.id === state.myTeam;
    const isH = t.id === state.hostId;
    const kicked = state.kickedTeams.has(t.id);
    const statusText = kicked ? 'Removed' : (isMe ? state.myName : (isH ? 'Host' : 'Open Seat'));
    return `
      <div class="team-pick ${isMe ? 'selected' : ''}">
        ${teamLogoHTML(t.id, 'md')}
        <div class="name">${t.id}</div>
        <div style="font-size:10px;color:var(--ink-muted);margin-top:2px;">${statusText}</div>
      </div>
    `;
  }).join('');
}

function startAuctionFromLobby() {
  if (!isHost()) { toast('Only the host can start the auction.'); return; }
  document.getElementById('waitingRoomSection').classList.add('hidden');
  switchTab('auction');
  nextLot();
}

function backToLobby() {
  if (state.auctionEnded) { startNewAuction(); return; }
  if (isHost()) {
    state.hostDisconnected = true;
    const nextSeat = TEAMS.find(t => t.id !== state.myTeam && !state.kickedTeams.has(t.id));
    if (nextSeat) { state.hostId = nextSeat.id; toast(`Host disconnected. ${nextSeat.short} temporarily holds host controls.`); }
  }
  document.getElementById('appHeader').classList.add('hidden');
  document.getElementById('waitingRoomSection').classList.add('hidden');
  document.getElementById('lobbySection').classList.remove('hidden');
  document.getElementById('nicknameInput').value = state.myName;
}

function startNewAuction() {
  clearInterval(state.timerHandle); clearTimeout(state.aiHandle);
  state.roomCode = newRoomCode(); state.auctionEnded = false; state.roomJoined = false;
  state.paused = false; state.ledger = []; state.setsCompleted = 0; state.lastSetName = '';
  state.requestedUnsoldQueue = []; state.passedTeams = new Set(); state.kickedTeams = new Set();
  resetTeams();
  document.getElementById('auctionEndedBanner').classList.add('hidden');
  document.getElementById('lobbyBackBtn').textContent = 'Lobby';
  document.getElementById('appHeader').classList.add('hidden');
  document.getElementById('waitingRoomSection').classList.add('hidden');
  document.getElementById('lobbySection').classList.remove('hidden');
  document.getElementById('roomCodeInput').value = '';
  toast('Ready to create a new IPL Auction room.');
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function preparePool() {
  const remainingSets = [...new Set(RAW_PLAYERS.map(x => x.set))].filter(s => !AUCTION_SET_ORDER.includes(s) && !/^(Pace|Spin) Bowlers$/.test(s));
  const setOrder = [...AUCTION_SET_ORDER, ...remainingSets];
  // Non-marquee pace and spin bowlers are mixed into two sets
  const bowlers = shuffle(RAW_PLAYERS.filter(x => !x.isMarquee && (x.set === 'Pace Bowlers' || x.set === 'Spin Bowlers')).map(x => x.id));
  const bowlerSet = new Map(bowlers.map((id, i) => [id, i < Math.ceil(bowlers.length / 2) ? 'Bowlers 1' : 'Bowlers 2']));
  const all = RAW_PLAYERS.map(x => ({ ...x, set: bowlerSet.get(x.id) || SET_LABEL[x.set] || x.set }));
  let ordered = [];
  setOrder.forEach(s => {
    ordered = ordered.concat(shuffle(all.filter(x => x.set === s).map(x => ({ ...x, status: 'upcoming', soldTo: null, soldL: 0, requestedUnsold: false, skipVotes: new Set() }))));
  });
  state.pool = ordered;
}
function shuffleCurrentSet() {
  if (!isHost()) return;
  const resolved = state.pool.filter(x => x.status !== 'upcoming');
  const current = state.pool[state.currentIndex];
  const remainingUpcoming = state.pool.filter(x => x.status === 'upcoming' && (!current || x.id !== current.id));
  const remainingSets = [...new Set(remainingUpcoming.map(x => x.set))].filter(s => !AUCTION_SET_ORDER.includes(s));
  const setOrder = [...AUCTION_SET_ORDER, ...remainingSets];
  let reordered = [];
  setOrder.forEach(s => {
    const grp = remainingUpcoming.filter(x => x.set === s);
    if (grp.length) reordered = reordered.concat(shuffle(grp));
  });
  state.pool = current && current.status === 'upcoming'
    ? [...resolved, current, ...reordered]
    : [...resolved, ...reordered];
  state.currentIndex = resolved.length;
  addSystemMessage('Host shuffled players within each set (Marquee order preserved).');
  toast('Sets shuffled in order.');
  renderPool();
}
function formatINR(lakhs) {
  if (lakhs >= 100) return `Rs ${(lakhs / 100).toFixed(2).replace(/\.00$/, '')} Cr`;
  return `Rs ${lakhs} L`;
}
function nextIncrement(currentL) {
  if (currentL < 100) return 5;
  if (currentL < 200) return 10;
  if (currentL < 500) return 20;
  return 25;
}
function canTeamBid(teamId, player, amountL) {
  const t = state.teams[teamId];
  if (t.players.length >= 25) return { ok: false, reason: 'Squad full (25 max)' };
  if (player.nat === 'OS' && t.overseas >= 8) return { ok: false, reason: 'Overseas cap (8 max)' };
  if (amountL > t.purseL) return { ok: false, reason: 'Insufficient purse' };
  if (player.isMarquee && (t.marqueeSpentL + amountL > 8000)) return { ok: false, reason: 'Strict 80 Cr Marquee ceiling' };
  if (amountL >= 2000 && t.tier20to30 >= 1) return { ok: false, reason: 'Max 1 player in 20+ Cr' };
  if (amountL >= 1500 && t.tier15to20 >= 4) return { ok: false, reason: 'Max 4 players in 15+ Cr' };
  return { ok: true };
}

function nextLot() {
  clearInterval(state.timerHandle); clearTimeout(state.aiHandle);
  if (state.auctionEnded) return;
  const idx = state.pool.findIndex(x => x.status === 'upcoming');
  if (idx === -1) { endAuction(); return; }
  const pObj = state.pool[idx];
  if (state.lastSetName && state.lastSetName !== pObj.set) {
    state.setsCompleted++;
    if (state.setsCompleted % 2 === 0 && state.requestedUnsoldQueue.length > 0) openUnsoldPopup(state.requestedUnsoldQueue[0]);
  }
  if (state.lastSetName !== pObj.set) document.getElementById('setFilterSelect').value = pObj.set;
  state.lastSetName = pObj.set;
  state.currentIndex = idx;
  state.currentBidL = 0; state.currentLeader = null; state.passedTeams = new Set(); state.clock = state.timerDuration;
  pObj.skipVotes = new Set();
  renderLotStage(); renderPool(); renderMyPurse(); startTimers();
}
function startTimers() {
  clearInterval(state.timerHandle); clearTimeout(state.aiHandle);
  state.timerHandle = setInterval(() => {
    if (state.paused || state.auctionEnded) return;
    state.clock--;
    if (state.clock > 0) playTickSound(state.clock <= 3);
    const cd = document.getElementById('clockDisplay');
    if (cd) cd.textContent = state.clock + 's';
    if (state.clock <= 0) finalizeLot();
  }, 1000);
  scheduleAiBid();
}
function scheduleAiBid() {
  const aiBox = document.getElementById('aiToggle'); if (!aiBox || !aiBox.checked || state.paused || state.auctionEnded) return;
  clearTimeout(state.aiHandle);
  state.aiHandle = setTimeout(() => {
    if (state.paused || state.auctionEnded) return;
    const pl = state.pool[state.currentIndex];
    if (!pl || pl.status !== 'upcoming') return;
    const nextAmt = state.currentBidL === 0 ? pl.baseL : state.currentBidL + nextIncrement(state.currentBidL);
    const maxWilling = pl.baseL * (pl.isMarquee ? (2.5 + Math.random() * 5.0) : (1.5 + Math.random() * 2.8));
    if (nextAmt > maxWilling) return;
    const eligible = TEAMS.filter(t => t.id !== state.myTeam && t.id !== state.currentLeader && !state.passedTeams.has(t.id) && canTeamBid(t.id, pl, nextAmt).ok);
    if (eligible.length === 0) return;
    placeBid(eligible[Math.floor(Math.random() * eligible.length)].id, nextAmt);
    scheduleAiBid();
  }, 1400 + Math.random() * 1900);
}
function passCurrentPlayer() {
  if (state.auctionEnded) return;
  if (state.currentLeader === state.myTeam) { toast('You already hold the highest bid.'); return; }
  state.passedTeams.add(state.myTeam);
  toast('Passed on this player until next lot.');
  renderLotStage();
}
function placeMyBid() {
  if (state.auctionEnded) return;
  const pl = state.pool[state.currentIndex];
  if (!pl) return;
  if (state.passedTeams.has(state.myTeam)) { toast('You passed on this player.'); return; }
  if (state.currentLeader === state.myTeam) { toast('Wait for another franchise to bid before bidding again.'); return; }
  const nextAmt = state.currentBidL === 0 ? pl.baseL : state.currentBidL + nextIncrement(state.currentBidL);
  const check = canTeamBid(state.myTeam, pl, nextAmt);
  if (!check.ok) { toast(check.reason); return; }
  placeBid(state.myTeam, nextAmt);
}
function placeBid(teamId, amountL) {
  const inc = state.currentBidL === 0 ? 0 : amountL - state.currentBidL;
  state.currentBidL = amountL; state.currentLeader = teamId; state.clock = state.timerDuration;
  const t = TEAMS.find(x => x.id === teamId);
  state.ledger.unshift({ type: 'bid', teamId, text: inc === 0 ? `${t.short} opened at ${formatINR(amountL)}` : `${t.short} bid +${formatINR(inc)} (${formatINR(amountL)})` });
  renderLotStage(); renderLedger(); scheduleAiBid(); broadcastRoomSnapshot();
}
function castSkipVote() {
  if (state.auctionEnded) return;
  if (state.currentBidL > 0) { toast('Force Unsold is disabled once bidding has started.'); return; }
  const pl = state.pool[state.currentIndex];
  if (!pl) return;
  if (pl.skipVotes.has(state.myTeam)) pl.skipVotes.delete(state.myTeam);
  else pl.skipVotes.add(state.myTeam);
  renderLotStage();
  if (pl.skipVotes.size >= 10) {
    toast('All 10/10 franchises agreed. Unsold immediately.', 'unsold');
    state.currentLeader = null; finalizeLot();
  }
}
function finalizeLot() {
  clearInterval(state.timerHandle); clearTimeout(state.aiHandle);
  const pl = state.pool[state.currentIndex];
  if (!pl) return;
  if (state.currentLeader) {
    pl.status = 'sold'; pl.soldTo = state.currentLeader; pl.soldL = state.currentBidL;
    const t = state.teams[state.currentLeader];
    t.purseL -= pl.soldL;
    if (pl.isMarquee) t.marqueeSpentL += pl.soldL; else t.nonMarqueeSpentL += pl.soldL;
    if (pl.soldL >= 2000) t.tier20to30++;
    if (pl.soldL >= 1500) t.tier15to20++;
    if (pl.nat === 'OS') t.overseas++;
    t.players.push(pl);
    const meta = TEAMS.find(x => x.id === state.currentLeader);
    state.soldHistory.unshift({ name: pl.name, teamId: state.currentLeader, amountL: pl.soldL });
    state.ledger.unshift({ type: 'sold', teamId: state.currentLeader, text: `SOLD: ${pl.name} to ${meta.short} for ${formatINR(pl.soldL)}` });
    addSystemMessage(`${pl.name} sold to ${meta.short} for ${formatINR(pl.soldL)}.`);
    playSoldSound(); toast(`${pl.name} SOLD to ${meta.short} (${formatINR(pl.soldL)})`, 'sold');
  } else {
    pl.status = 'unsold';
    state.ledger.unshift({ type: 'unsold', teamId: null, text: `UNSOLD: ${pl.name} (${pl.set})` });
    playUnsoldSound(); toast(`${pl.name} went UNSOLD`, 'unsold');
  }
  renderLedger(); renderPool(); renderMyPurse(); renderXiBuilder();
  if (!state.auctionEnded) setTimeout(nextLot, 1800);
}
function requestUnsoldBack(playerId) {
  const pl = state.pool.find(x => x.id === playerId);
  if (!pl || pl.requestedUnsold) return;
  pl.requestedUnsold = true; state.requestedUnsoldQueue.push(playerId);
  addSystemMessage(`${state.myName || state.myTeam} requested ${pl.name} back from unsold.`); toast(`Requested ${pl.name}. Auto pop-up triggers after 2 sets.`); renderPool();
}
function openUnsoldPopup(playerId) {
  const pl = state.pool.find(x => x.id === playerId);
  if (!pl) return;
  document.getElementById('unsoldPopupText').textContent = `A manager requested ${pl.name} (${pl.set}, Base ${formatINR(pl.baseL)}) back into the auction pool.`;
  document.getElementById('unsoldPopup').classList.remove('hidden');
}
function closeUnsoldPopup(accept) {
  const pid = state.requestedUnsoldQueue.shift();
  document.getElementById('unsoldPopup').classList.add('hidden');
  if (accept && pid) {
    const pl = state.pool.find(x => x.id === pid);
    if (pl) {
      pl.status = 'upcoming';
      state.pool.splice(state.pool.indexOf(pl), 1);
      state.pool.splice(state.currentIndex + 1, 0, pl);
      toast(`${pl.name} queued as the next lot.`); renderPool();
    }
  }
}
function togglePause() {
  if (!isHost()) return;
  state.paused = !state.paused;
  document.getElementById('pauseBtn').textContent = state.paused ? 'Resume' : 'Pause';
  const banner = document.getElementById('auctionStatusBanner');
  if (banner) {
    banner.classList.remove('hidden', 'paused', 'resumed');
    banner.classList.add(state.paused ? 'paused' : 'resumed');
    banner.textContent = state.paused ? 'Auction paused' : 'Auction resumed';
  }
  const msg = state.paused ? 'Auction paused' : 'Auction resumed';
  state.chatMessages.push({ sys: true, kind: state.paused ? 'paused-msg' : 'resumed-msg', author: 'Host', text: msg });
  if (state.chatMessages.length > 20) state.chatMessages = state.chatMessages.slice(-20);
  renderChat();
}
function changeTimerSetting() { if (!isHost()) return; state.timerDuration = Number(document.getElementById('timerSelect').value); state.clock = state.timerDuration; addSystemMessage(`Host changed bid clock to ${state.timerDuration} seconds.`); }
function endAuction() {
  clearInterval(state.timerHandle); clearTimeout(state.aiHandle);
  state.auctionEnded = true; state.paused = true;
  document.getElementById('auctionEndedBanner').classList.remove('hidden');
  document.getElementById('lobbyBackBtn').textContent = 'New Auction';
  syncHostPermissionUI(); renderLotStage();
  toast('Auction ended permanently. Start a new auction to play again.');
  switchTab('analyzer');
}

function renderLotStage() {
  const pl = state.pool[state.currentIndex];
  if (!pl) return;
  const resolved = state.pool.filter(x => x.status !== 'upcoming').length;
  document.getElementById('lotNumber').textContent = `Lot ${String(resolved + 1).padStart(3,'0')}`;
  document.getElementById('lotSetName').textContent = pl.set;
  document.getElementById('resolvedCount').textContent = `${resolved} / ${state.pool.length}`;
  document.getElementById('clockDisplay').textContent = state.clock + 's';
  const nextAmt = state.currentBidL === 0 ? pl.baseL : state.currentBidL + nextIncrement(state.currentBidL);
  const holderHTML = state.currentLeader ? `${teamLogoHTML(state.currentLeader, 'sm')} <span>${TEAMS.find(t=>t.id===state.currentLeader).name}</span>` : `<span style="color:var(--ink-muted);">Opening at base price</span>`;
  const locked = state.auctionEnded || state.passedTeams.has(state.myTeam) || state.currentLeader === state.myTeam;

  document.getElementById('stageContent').innerHTML = `
    <div class="player-stage">
      <div>
        <div class="player-badges">
          ${flagHTML(pl.nat)}
          <span class="badge green">${pl.role}</span>
          <span class="badge gold">${pl.stats.source === 'IPL' ? 'IPL Stats' : (pl.stats.source === 'Unverified' ? 'Unverified' : 'No IPL yet')}</span>
          ${pl.isMarquee ? '<span class="badge red">Marquee Player</span>' : ''}
        </div>
        <h2 class="serif" style="font-size:32px;margin-bottom:4px;">${pl.name}</h2>
        <div style="font-size:13px;color:var(--ink-muted);">Base Price: <strong>${formatINR(pl.baseL)}</strong> &middot; ${pl.set}</div>
      </div>
      <div id="myPurseCard"></div>
      <div class="bid-box">
        <div class="label">Highest Bid</div>
        <div class="amount num">${formatINR(state.currentBidL === 0 ? pl.baseL : state.currentBidL)}</div>
        <div class="holder">${holderHTML}</div>
      </div>
    </div>
    <div class="stats-grid">
      <div class="stat-cell"><div class="k">Matches</div><div class="v num">${pl.stats.matches}</div></div>
      <div class="stat-cell"><div class="k">Runs</div><div class="v num">${pl.stats.runs}</div></div>
      <div class="stat-cell"><div class="k">Avg</div><div class="v num">${pl.stats.avg}</div></div>
      <div class="stat-cell"><div class="k">Strike Rate</div><div class="v num">${pl.stats.sr}</div></div>
      <div class="stat-cell"><div class="k">Wickets</div><div class="v num">${pl.stats.wickets}</div></div>
      <div class="stat-cell"><div class="k">Economy</div><div class="v num">${pl.stats.econ}</div></div>
      <div class="stat-cell"><div class="k">Catches</div><div class="v num">${pl.stats.catches}</div></div>
    </div>
    <div class="progress-bar-thin"><div style="width:${Math.max(0,(state.clock/state.timerDuration)*100)}%;"></div></div>
    <div class="action-row">
      <button class="btn btn-outline" ${state.auctionEnded?'disabled':''} ${state.currentBidL > 0 ? 'disabled title="Disabled once bidding has started"' : ''} onclick="castSkipVote()">${pl.skipVotes.has(state.myTeam)?'Undo Unsold Vote':'Force Unsold'} (${pl.skipVotes.size}/10)</button>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <span style="font-size:12px;color:var(--ink-muted);">Next: <strong>+${formatINR(state.currentBidL===0 ? pl.baseL : nextIncrement(state.currentBidL))}</strong></span>
        <button class="btn btn-outline" ${(state.auctionEnded || state.passedTeams.has(state.myTeam))?'disabled':''} onclick="passCurrentPlayer()">${state.passedTeams.has(state.myTeam)?'Passed':'Pass'}</button>
        <button class="btn btn-bid-gold big-bid" ${locked?'disabled':''} onclick="placeMyBid()">Bid</button>
      </div>
    </div>
  `;
  renderMyPurse();
}


function addSystemMessage(text) {
  state.ledger.unshift({ type: 'sys', teamId: null, text: text });
  renderLedger();
}
function sendChatMessage() {
  const inp = document.getElementById('chatInput');
  if (!inp) return;
  const txt = inp.value.trim();
  if (!txt) return;
  inp.value = '';
  state.chatMessages.push({ sys: false, author: state.myName || state.myTeam, text: txt });
  if (state.chatMessages.length > 20) state.chatMessages = state.chatMessages.slice(-20);
  renderChat();
}
function renderChat() {
  const box = document.getElementById('roomChatMessages');
  if (!box) return;
  box.innerHTML = state.chatMessages.map(m =>
    `<div class="chat-msg ${m.kind ? m.kind : (m.sys ? 'sys' : '')}"><strong>${m.author}:</strong> ${m.text}</div>`
  ).join('') || '<div style="font-size:11px;color:var(--ink-muted);">No messages yet.</div>';
  box.scrollTop = box.scrollHeight;
}

function renderLedger() {
  const soldWrap = document.getElementById('lastSoldList');
  if (soldWrap) {
    soldWrap.innerHTML = state.soldHistory.slice(0, 5).map(s => `
      <div class="sold-chip">
        <span style="display:flex;align-items:center;gap:6px;">${teamLogoHTML(s.teamId, 'sm')} <strong>${s.name}</strong></span>
        <span class="num" style="color:var(--accent);font-weight:700;">${formatINR(s.amountL)}</span>
      </div>
    `).join('') || '<div style="font-size:11px;color:var(--ink-muted);">No players sold yet.</div>';
  }
  const bidsOnly = state.ledger.filter(x => x.type === 'bid').slice(0, 4);
  document.getElementById('bidLedger').innerHTML = bidsOnly.map(item => `
    <div class="ledger-row">
      ${item.teamId ? teamLogoHTML(item.teamId, 'sm') : '<span style="width:28px;text-align:center;">-</span>'}
      <span style="font-size:12px;">${item.text}</span>
    </div>
  `).join('') || '<div style="font-size:11px;color:var(--ink-muted);">Waiting for opening bids.</div>';
  renderChat();
}
function renderMyPurse() {
  const card = document.getElementById('myPurseCard');
  if (!card) return;
  const t = state.teams[state.myTeam];
  const tile = (k, v) => `<div class="quota"><span>${k}</span><strong>${v}</strong></div>`;
  card.innerHTML = `<div class="quota-title">Your Purse &amp; Quotas</div><div class="quota-grid">
    ${tile('Purse Left', formatINR(t.purseL))}${tile('Squad', `${t.players.length}/25`)}${tile('Overseas', `${t.overseas}/8`)}
    ${tile('Marquee / 80 Cr', formatINR(t.marqueeSpentL))}${tile('20+ Cr', `${t.tier20to30}/1`)}${tile('15+ Cr', `${t.tier15to20}/4`)}</div>`;
}

function populateSetFilter() {
  const sets = AUCTION_SET_ORDER.filter(s => state.pool.some(x => x.set === s));
  document.getElementById('setFilterSelect').innerHTML = sets.map((s, i) => `<option value="${s}" ${i === 0 ? 'selected' : ''}>${s}</option>`).join('');
}
function switchPoolTab(t) {
  state.poolTab = t;
  document.querySelectorAll('.pool-tab').forEach(b => b.classList.toggle('active', b.dataset.ptab === t));
  renderPool();
}
function renderPool() {
  const setF = document.getElementById('setFilterSelect').value;
  const q = document.getElementById('poolSearchInput').value.trim().toLowerCase();
  document.getElementById('countUpcoming').textContent = state.pool.filter(x=>x.status==='upcoming').length;
  document.getElementById('countSold').textContent = state.pool.filter(x=>x.status==='sold').length;
  document.getElementById('countUnsold').textContent = state.pool.filter(x=>x.status==='unsold').length;
  const list = state.pool.filter(x => x.status === state.poolTab && (setF === 'ALL' || x.set === setF) && (!q || x.name.toLowerCase().includes(q)));
  document.getElementById('poolList').innerHTML = list.map(pl => {
    let right = `<span class="num" style="font-weight:600;">${formatINR(pl.baseL)}</span>`;
    if (pl.status === 'sold') {
      const tm = TEAMS.find(t=>t.id===pl.soldTo);
      right = `<span style="display:flex;align-items:center;gap:6px;">${teamLogoHTML(tm.id,'sm')} <strong class="num">${formatINR(pl.soldL)}</strong></span>`;
    } else if (pl.status === 'unsold') {
      right = pl.requestedUnsold ? `<span class="badge gold">Queued (2 sets)</span>` : `<button class="btn btn-outline" style="padding:4px 10px;font-size:12px;" onclick="requestUnsoldBack('${pl.id}')">Request Back</button>`;
    }
    return `
      <div class="pool-item">
        <div style="display:flex;align-items:center;gap:8px;">
          ${flagHTML(pl.nat)}
          <div><strong>${pl.name}</strong> <span class="badge green">${pl.role}</span>
            <div style="font-size:12px;color:var(--ink-muted);">${pl.set} &middot; Base ${formatINR(pl.baseL)}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          ${(isHost() && !state.auctionEnded && pl.status==='upcoming') ? `<button class="btn btn-outline" style="padding:3px 8px;font-size:11px;" onclick="moveToHammer('${pl.id}')">Move to Hammer</button>` : ''}
          ${right}
        </div>
      </div>
    `;
  }).join('') || '<div style="padding:20px;text-align:center;color:var(--ink-muted);">No players match this filter.</div>';
}

let draggedPlayerId = null;
function countOsInTop12(teamId, excludePid) {
  const t = state.teams[teamId];
  const map = state.lineup[teamId] || {};
  return t.players.filter(pl => pl.id !== excludePid && pl.nat === 'OS' && map[pl.id] >= 1 && map[pl.id] <= 12).length;
}
function setLineupSlot(pid, val) {
  const t = state.teams[state.myTeam];
  const pl = t.players.find(x => x.id === pid);
  const map = state.lineup[state.myTeam];
  const slot = Number(val);
  if (!slot) {
    delete map[pid];
  } else {
    if (pl && pl.nat === 'OS' && countOsInTop12(state.myTeam, pid) >= 4) {
      toast('Max 4 overseas players allowed in Playing 11 + Impact (1-12).');
      renderXiBuilder();
      return;
    }
    Object.keys(map).forEach(k => { if (map[k] === slot) delete map[k]; });
    map[pid] = slot;
  }
  renderXiBuilder();
}
function onXiDragStart(pid) { draggedPlayerId = pid; }
function onXiDragOver(e) { e.preventDefault(); e.currentTarget.classList.add('drag-over'); }
function onXiDragLeave(e) { e.currentTarget.classList.remove('drag-over'); }
function onXiDrop(e, targetSlot) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  if (!draggedPlayerId) return;
  setLineupSlot(draggedPlayerId, targetSlot);
  draggedPlayerId = null;
}
function renderXiBuilder() {
  const myTeam = state.teams[state.myTeam], map = state.lineup[state.myTeam];
  const os12 = countOsInTop12(state.myTeam, null);
  document.getElementById('xiCountLabel').textContent = `${Object.keys(map).length}/12`;
  const sorted = [...myTeam.players].sort((a, b) => (map[a.id] || 99) - (map[b.id] || 99));
  const osBadge = `<div style="font-size:11px;color:${os12>4?'var(--crimson)':'var(--ink-muted)'};margin-bottom:4px;">Overseas in 1-12: <strong>${os12}/4</strong></div>`;
  document.getElementById('xiBuilderList').innerHTML = osBadge + (sorted.map((pl, idx) => {
    const cur = map[pl.id] || 0;
    const targetDrop = cur || Math.min(12, Object.keys(map).length + 1);
    const opts = [`<option value="0">Bench</option>`].concat(Array.from({length: 12}, (_, i) => {
      const s = i + 1;
      return `<option value="${s}" ${cur === s ? 'selected' : ''}>${s === 12 ? '12 (Impact)' : '#' + s}</option>`;
    })).join('');
    return `
      <div class="xi-drag-item" draggable="true"
           ondragstart="onXiDragStart('${pl.id}')"
           ondragover="onXiDragOver(event)"
           ondragleave="onXiDragLeave(event)"
           ondrop="onXiDrop(event, ${targetDrop})">
        <div style="display:flex;align-items:center;gap:6px;">
          ${flagHTML(pl.nat)}
          <div><strong>${cur ? (cur===12?'IMP · ':'#'+cur+' · ') : ''}${pl.name}</strong><div style="color:var(--ink-muted);">${pl.role} &middot; ${formatINR(pl.soldL)}</div></div>
        </div>
        <select class="xi-slot-select" onchange="setLineupSlot('${pl.id}', this.value)">${opts}</select>
      </div>
    `;
  }).join('') || '<div style="font-size:12px;color:var(--ink-muted);">Win players to build your 1-12 lineup order.</div>');
}
function moveToHammer(pid) {
  if (!isHost() || state.auctionEnded) return;
  const idx = state.pool.findIndex(x => x.id === pid);
  if (idx === -1) return;
  const [pl] = state.pool.splice(idx, 1);
  pl.status = 'upcoming';
  state.pool.splice(state.currentIndex + 1, 0, pl);
  toast(`${pl.name} moved to hammer next.`);
  renderPool();
}
function kickTeam(teamId) {
  if (!isHost() || teamId === state.myTeam) return;
  state.kickedTeams.add(teamId);
  toast(`${teamId} removed from the room by host.`);
  renderFranchises();
}


const roomChannel = ('BroadcastChannel' in window) ? new BroadcastChannel('ipl_auction_sync') : null;
function broadcastRoomSnapshot() {
  if (!roomChannel) return;
  roomChannel.postMessage({
    type: 'SYNC_STATE',
    roomCode: state.roomCode,
    currentIndex: state.currentIndex,
    currentBidL: state.currentBidL,
    currentLeader: state.currentLeader,
    clock: state.clock,
    paused: state.paused,
    timerDuration: state.timerDuration,
    ledger: state.ledger.slice(0, 20),
    soldHistory: state.soldHistory.slice(0, 10),
    chatMessages: state.chatMessages.slice(-20),
    teams: state.teams,
    poolStatus: state.pool.map(x => ({ id: x.id, status: x.status, soldTo: x.soldTo, soldL: x.soldL }))
  });
}
if (roomChannel) {
  roomChannel.onmessage = (ev) => {
    const d = ev.data;
    if (!d || d.roomCode !== state.roomCode) return;
    if (d.type === 'REQUEST_SYNC' && isHost()) { broadcastRoomSnapshot(); return; }
    if (d.type !== 'SYNC_STATE') return;
    if (isHost()) return;
    state.currentIndex = d.currentIndex;
    state.currentBidL = d.currentBidL;
    state.currentLeader = d.currentLeader;
    state.clock = d.clock;
    state.paused = d.paused;
    state.timerDuration = d.timerDuration;
    state.ledger = d.ledger || state.ledger;
    state.soldHistory = d.soldHistory || state.soldHistory;
    state.chatMessages = d.chatMessages || state.chatMessages;
    if (d.teams) state.teams = d.teams;
    if (Array.isArray(d.poolStatus)) {
      const map = new Map(d.poolStatus.map(x => [x.id, x]));
      state.pool.forEach(pl => {
        const hit = map.get(pl.id);
        if (hit) { pl.status = hit.status; pl.soldTo = hit.soldTo; pl.soldL = hit.soldL; }
      });
    }
    renderLotStage(); renderLedger(); renderPool(); renderMyPurse();
  };
}

function joinInvitedRoom() {
  const nm = document.getElementById('nicknameInput').value.trim();
  if (!nm) { toast('Please enter your nickname to join.'); return; }
  if (state.kickedTeams.has(state.myTeam)) { toast('This franchise was removed by the host.'); return; }
  state.myName = nm;
  state.hostId = 'AI_HOST'; // Guest is strictly a player, not host
  if (!state.pool.length) { preparePool(); populateSetFilter(); state.currentIndex = 0; }
  document.getElementById('lobbySection').classList.add('hidden');
  document.getElementById('waitingRoomSection').classList.add('hidden');
  document.getElementById('appHeader').classList.remove('hidden');
  document.getElementById('headerRoomCode').textContent = state.roomCode;
  document.getElementById('sideRoomCode').textContent = state.roomCode;
  document.getElementById('headerUserPill').innerHTML = `${teamLogoHTML(state.myTeam, 'sm')} <span>${state.myName} (Player)</span>`;
  syncHostPermissionUI();
  switchTab('auction');
  renderLotStage(); renderLedger(); renderPool(); renderMyPurse();
  roomChannel?.postMessage({ type: 'REQUEST_SYNC', roomCode: state.roomCode });
}

function downloadSquadImage(teamId) {
  const tm = TEAMS.find(x => x.id === teamId);
  const t = state.teams[teamId];
  if (!tm || !t) return;
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 180 + Math.max(1, t.players.length) * 34;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0B1426';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#EAB308';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(`${tm.name} (${tm.id}) — Room ${state.roomCode}`, 36, 58);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '18px Inter, sans-serif';
  ctx.fillText(`Players: ${t.players.length}/25   |   Overseas: ${t.overseas}/8   |   Purse Left: ${formatINR(t.purseL)}`, 36, 98);
  ctx.strokeStyle = '#2A416B';
  ctx.beginPath(); ctx.moveTo(36, 122); ctx.lineTo(924, 122); ctx.stroke();

  if (!t.players.length) {
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('No players bought yet.', 36, 162);
  } else {
    const map = state.lineup[teamId] || {};
    [...t.players].sort((a, b) => (map[a.id] || 99) - (map[b.id] || 99)).forEach((pl, i) => {
      const slot = map[pl.id];
      const y = 158 + i * 34;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(`${slot ? (slot === 12 ? 'IMPACT' : '#' + slot) : 'BENCH'}   ${pl.name} (${pl.nat}) — ${pl.role}`, 36, y);
      ctx.fillStyle = '#EAB308';
      ctx.fillText(formatINR(pl.soldL), 760, y);
    });
  }
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `${tm.id}_Squad_${state.roomCode}.png`;
  a.click();
  toast(`Downloaded ${tm.id} squad image.`);
}

function downloadSquadDoc(teamId) { downloadSquadImage(teamId); }

function renderFranchises() {
  const groups = [
    { label: 'WICKET-KEEPERS', match: r => r === 'WK-batter' },
    { label: 'BATSMEN', match: r => r === 'Batter' },
    { label: 'ALL-ROUNDERS', match: r => r === 'All-rounder' },
    { label: 'BOWLERS', match: r => r === 'Pace bowler' || r === 'Spin bowler' }
  ];
  document.getElementById('franchisesGrid').innerHTML = TEAMS.map(tm => {
    const t = state.teams[tm.id];
    const body = groups.map(g => {
      const members = t.players.filter(pl => g.match(pl.role));
      if (!members.length) return '';
      return `
        <div class="role-group-hdr">${g.label} (${members.length})</div>
        ${members.map(pl => `
          <div class="squad-row">
            <span>${pl.name}${pl.nat === 'OS' ? '<span class="os-tag">OS</span>' : ''}</span>
            <strong class="num" style="color:var(--accent);">${formatINR(pl.soldL)}</strong>
          </div>
        `).join('')}
      `;
    }).join('') || '<span style="font-size:12px;color:var(--ink-muted);">No players bought yet.</span>';

    return `
      <div class="card">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
          ${teamLogoHTML(tm.id, 'lg')}
          <div style="flex:1;">
            <div class="serif" style="font-weight:700;font-size:16px;">${tm.name} ${state.hostId===tm.id?'<span class="badge gold">Host</span>':''} ${state.kickedTeams.has(tm.id)?'<span class="badge red">Removed</span>':''}</div>
            <div style="font-size:12px;color:var(--ink-muted);">${t.players.length}/25 &middot; ${t.overseas}/8 OS &middot; Purse ${formatINR(t.purseL)}</div>
          </div>
          <div style="display:flex;gap:4px;"><button class="btn btn-outline fran-dl-btn" onclick="downloadSquadImage('${tm.id}')">Download</button>${(isHost() && tm.id!==state.myTeam && !state.kickedTeams.has(tm.id)) ? `<button class="btn btn-danger" style="padding:4px 9px;font-size:11px;" onclick="kickTeam('${tm.id}')">Kick</button>` : ''}</div>
        </div>
        <div style="max-height:260px;overflow-y:auto;padding-right:4px;">${body}</div>
      </div>
    `;
  }).join('');
}
const TOP_ORDER_CORE = new Set(['virat_kohli', 'rohit_sharma', 'shubman_gill', 'sai_sudharsan', 'yashasvi_jaiswal', 'ruturaj_gaikwad', 'finn_allen', 'devon_conway', 'abhishek_sharma', 'vaibhav_sooryavanshi', 'sanju_samson', 'tim_seifert', 'prabhsimran_singh', 'priyansh_arya']);
const isKeeper = p => p.role === 'WK-batter' || FLEX_WK_CORE.has(p.id);
// best 12 by rating, with a wicketkeeper and at most 4 overseas
function autoXI(sorted) {
  const xi = [];
  const add = p => { if (p && xi.length < 12 && !xi.includes(p) && (p.nat !== 'OS' || xi.filter(x => x.nat === 'OS').length < 4)) xi.push(p); };
  add(sorted.find(isKeeper));
  sorted.forEach(add);
  return xi;
}
const FLEX_WK_CORE = new Set(['kl_rahul', 'rishabh_pant', 'sanju_samson', 'jos_buttler', 'quinton_de_kock', 'phil_salt', 'ishan_kishan']);
const FINISHER_CORE = new Set(['rinku_singh', 'shivam_dube', 'shashank_singh', 'david_miller', 'tim_david', 'tristan_stubbs', 'rahul_tewatia', 'ashutosh_sharma', 'ramandeep_singh']);

function roleFitMultiplier(pl, slot) {
  if (!slot || slot > 12) return 1.0;
  const id = pl.id;
  if (slot <= 3) {
    if (TOP_ORDER_CORE.has(id) || FLEX_WK_CORE.has(id) || pl.role === 'Batter' || pl.role === 'WK-batter') return 1.12;
    if (pl.role === 'Pace bowler' || pl.role === 'Spin bowler') return 0.55;
    return 0.90;
  }
  if (slot <= 6) {
    if (FLEX_WK_CORE.has(id) || pl.role === 'All-rounder' || pl.role === 'Batter' || pl.role === 'WK-batter') return 1.10;
    return 0.72;
  }
  if (slot <= 8) {
    if (FINISHER_CORE.has(id) || pl.role === 'All-rounder') return 1.14;
    if (pl.role === 'Pace bowler' || pl.role === 'Spin bowler') return 0.85;
    return 0.78;
  }
  if (pl.role === 'Pace bowler' || pl.role === 'Spin bowler' || pl.role === 'All-rounder') return 1.12;
  if (slot === 12) return 1.0;
  return 0.62;
}

function calcPlayerPower(pl, mult, slot = 0) {
  const b = (pl.stats.runs * 0.03) + (pl.stats.avg * 0.85) + (pl.stats.sr > 125 ? (pl.stats.sr - 100) * 0.42 : 0);
  const w = (pl.stats.wickets * 1.5) + (pl.stats.econ > 0 ? Math.max(0, 10 - pl.stats.econ) * 10 : 0);
  const f = pl.stats.catches * 0.6;
  const m = pl.isMarquee ? 16 : 0;
  return (b + w + f + m) * mult * roleFitMultiplier(pl, slot);
}

// Points per match; fewer than 10 matches in a period counts as 10, so short bursts do not top the list
function periodRate(id, years) {
  let pts = 0, m = 0;
  years.forEach(y => { const s = seasonStat(id, y); pts += s.points || 0; m += s.matches || 0; });
  return m ? pts / Math.max(m, 10) : null;
}
function playerRating(pl) {
  const recent = periodRate(pl.id, [2023, 2024, 2025, 2026]), old = periodRate(pl.id, [2020, 2021, 2022]);
  if (recent !== null && old !== null) return 0.8 * recent + 0.2 * old;
  return recent !== null ? recent : 0.2 * (old || 0);
}
function seasonStat(id, year) {
  const row = (STATS[id] || {})[year];
  return row ? Object.fromEntries(STAT_COLS.map((c, i) => [c, row[i]])) : {};
}
const DEPTS = [
  ['Openers', 3, p => TOP_ORDER_CORE.has(p.id) || p.role === 'WK-batter' || (p.role === 'Batter' && p.isMarquee)],
  ['Middle', 4, p => (p.role === 'Batter' || p.role === 'WK-batter') && !TOP_ORDER_CORE.has(p.id)],
  ['Finishers', 3, p => FINISHER_CORE.has(p.id) || p.role === 'All-rounder'],
  ['All-rounders', 3, p => p.role === 'All-rounder'],
  ['Spin', 2, p => p.role === 'Spin bowler'],
  ['Pace', 4, p => p.role === 'Pace bowler']
];
function renderAnalyzer() {
  const sum = a => a.reduce((n, p) => n + playerRating(p), 0);
  const rows = TEAMS.map(tm => {
    const t = state.teams[tm.id], map = state.lineup[tm.id] || {};
    const sorted = [...t.players].sort((a, b) => playerRating(b) - playerRating(a));
    const auto = !Object.keys(map).length;     // no lineup chosen yet: rank the best 12 picked
    const xi = auto ? autoXI(sorted) : sorted.filter(p => map[p.id]);
    const bench = sorted.filter(p => !xi.includes(p));
    const depts = DEPTS.map(([, n, match]) => sum(xi.filter(match).slice(0, n)) / n);
    const roleFit = xi.length ? Math.min(100, Math.round(xi.reduce((n, p) => n + roleFitMultiplier(p, map[p.id] || 5), 0) / xi.length * 88)) : 0;
    return { tm, t, depts, roleFit, xiRaw: sum(xi) / 12, benchRaw: sum(bench) / 13, auto, ok: t.players.length >= 18 && t.players.some(isKeeper) };
  });
  // every score is measured against the best team in that column
  const scale = (get, out) => { const max = Math.max(...rows.map(get)); return r => max ? get(r) / max * out : 0; };
  const deptScore = DEPTS.map((_, i) => scale(r => r.depts[i], 100)), xi10 = scale(r => r.xiRaw, 10), bench10 = scale(r => r.benchRaw, 10);
  rows.forEach(r => {
    r.dept = deptScore.map(f => Math.round(f(r)));
    r.comp = Math.round(r.dept.reduce((a, b) => a + b, 0) / r.dept.length);
    r.xi = xi10(r); r.bench = bench10(r); r.final = r.xi;
  });
  const rankIn = (i, r) => r.dept[i] ? 1 + rows.filter(x => x.dept[i] > r.dept[i]).length : '-';
  rows.sort((a, b) => (b.ok - a.ok) || b.final - a.final);
  const team = r => `<div style="display:flex;align-items:center;gap:8px;">${teamLogoHTML(r.tm.id, 'sm')} <strong>${r.tm.short}</strong></div>`;
  document.getElementById('analyzerContent').innerHTML = `<div style="overflow-x:auto;"><table>
    <thead><tr><th>Rank</th><th>Franchise</th><th>Squad</th><th>Comp /100</th><th>Department Breakdown</th><th>Role Fit</th>
      <th>XI-12 /10</th><th>Bench /10</th><th>Final /10</th><th>Status</th></tr></thead>
    <tbody>${rows.map((r, i) => `<tr><td><strong>#${i + 1}</strong></td><td>${team(r)}</td>
      <td>${r.t.players.length} (${r.t.overseas} OS)</td><td><strong style="color:var(--accent);">${r.comp}/100</strong></td>
      <td><div class="dept-pills">${DEPTS.map(([name], d) => `<span class="dept-pill">${name} <strong>${r.dept[d]}</strong></span>`).join('')}</div></td>
      <td>${r.roleFit}/100</td><td>${r.xi.toFixed(1)}</td><td>${r.bench.toFixed(1)}</td>
      <td><strong style="color:var(--accent);">${r.final.toFixed(1)}/10</strong></td>
      <td>${r.ok ? '<span class="badge green">Qualified</span>' : '<span class="badge red">DQ (needs 18 + keeper)</span>'}${r.auto ? ' <span class="badge">Auto XI</span>' : ''}</td></tr>`).join('')}
    </tbody></table></div>
    <h3 class="serif" style="margin:22px 0 10px;">Department Rankings</h3>
    <div class="dept-boards">${DEPTS.map(([name], d) => `<div class="dept-board"><h4>${name}</h4>${[...rows].sort((a, b) => b.dept[d] - a.dept[d])
      .map(r => `<div><span>${rankIn(d, r)}. ${r.tm.short}</span><strong>${r.dept[d]}</strong></div>`).join('')}</div>`).join('')}</div>`;
}
const SCORING_TABLES = {
  batting: [
    ['Each run', '+1'],
    ['Boundary bonus (four)', '+6'],
    ['Six bonus', '+8'],
    ['25-run bonus', '+4'],
    ['Half-century (50-run) bonus', '+8'],
    ['75-run bonus', '+12'],
    ['Century (100-run) bonus', '+16'],
    ['Dismissal for a duck', '-2']
  ],
  sr: [
    ['Above 170', '+6'],
    ['150.01 - 170', '+4'],
    ['130 - 150', '+2'],
    ['60 - 70', '-2'],
    ['50 - 59.99', '-4'],
    ['Below 50', '-6']
  ],
  bowling: [
    ['Wicket (excluding run-out)', '+30'],
    ['Bonus (Bowled or LBW)', '+8'],
    ['3-wicket haul bonus', '+4'],
    ['4-wicket haul bonus', '+8'],
    ['5-wicket haul bonus', '+12'],
    ['Maiden over', '+12'],
    ['Dot ball', '+1']
  ],
  economy: [
    ['Below 5', '+6'],
    ['5 - 5.99', '+4'],
    ['6 - 7', '+2'],
    ['10 - 11', '-2'],
    ['11.01 - 12', '-4'],
    ['Above 12', '-6']
  ],
  fielding: [
    ['Catch', '+8'],
    ['3-catch bonus', '+4'],
    ['Stumping', '+12'],
    ['Run-out (direct hit)', '+12'],
    ['Run-out (not direct)', '+6'],
    ['Starting XI', '+4'],
    ['Impact Substitute', '+4'],
    ['Captain / Vice-Captain', '2x / 1.5x']
  ]
};

function renderScoringTable() {
  const sel = document.getElementById('scoringSectionSelect');
  const wrap = document.getElementById('scoringTableWrap');
  if (!sel || !wrap) return;
  const rows = SCORING_TABLES[sel.value] || [];
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Action</th><th style="text-align:right;">Points</th></tr></thead>
      <tbody>
        ${rows.map(([k,v]) => `<tr><td>${k}</td><td style="text-align:right;font-weight:700;color:var(--accent);">${v}</td></tr>`).join('')}
      </tbody>
    </table>
  `;
}

function calc2026Fantasy(pl) { return seasonStat(pl.id, 2026).points || 0; }
function renderFantasy() {
  const wrap = document.getElementById('fantasyRankingsContent');
  if (!wrap) return;
  const rows = TEAMS.map(tm => {
    const t = state.teams[tm.id];
    const map = state.lineup[tm.id] || {};
    const scored = t.players.map(pl => ({ pl, pts: calc2026Fantasy(pl), slot: map[pl.id] || 0 })).sort((a,b)=>b.pts-a.pts);
    let main12 = scored.filter(x => x.slot >= 1 && x.slot <= 12);
    if (main12.length < 12) main12 = main12.concat(scored.filter(x => !(x.slot >= 1 && x.slot <= 12)).slice(0, 12 - main12.length));
    const xiPts = main12.reduce((s,x)=>s+x.pts, 0);
    const squadPts = scored.reduce((s,x)=>s+x.pts, 0);
    return { tm, count: t.players.length, xiPts, squadPts };
  }).sort((a,b) => b.xiPts - a.xiPts || b.squadPts - a.squadPts);

  wrap.innerHTML = `
    <div style="overflow-x:auto;">
      <table>
        <thead><tr>
          <th>Rank</th>
          <th>Franchise</th>
          <th style="text-align:center;">Players</th>
          <th style="text-align:right;">XI-12 Pts (2026)</th>
          <th style="text-align:right;">Whole Squad Pts (2026)</th>
        </tr></thead>
        <tbody>
          ${rows.map((r,i) => `
            <tr>
              <td class="num"><strong>#${i+1}</strong></td>
              <td><div style="display:flex;align-items:center;gap:8px;">${teamLogoHTML(r.tm.id,'sm')} <strong>${r.tm.name}</strong></div></td>
              <td class="num" style="text-align:center;">${r.count}</td>
              <td class="num" style="text-align:right;"><strong style="color:var(--accent);">${r.xiPts.toLocaleString()}</strong></td>
              <td class="num" style="text-align:right;"><strong>${r.squadPts.toLocaleString()}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
  renderScoringTable();
}
function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.getElementById('waitingRoomSection').classList.add('hidden');
  ['auction','franchises','analyzer','fantasy','trade'].forEach(t => document.getElementById('tab-' + t).classList.toggle('hidden', t !== tab));
  if (tab === 'franchises') renderFranchises();
  if (tab === 'analyzer') renderAnalyzer();
  if (tab === 'fantasy') renderFantasy();
  if (tab === 'trade') openTradeTab();
}
function switchSideTab(st) {
  document.getElementById('stLedger').classList.toggle('active', st === 'ledger');
  document.getElementById('stChat').classList.toggle('active', st === 'chat');
  document.getElementById('stXi').classList.toggle('active', st === 'xi');
  document.getElementById('sideLedgerPane').classList.toggle('hidden', st !== 'ledger');
  document.getElementById('sideChatPane').classList.toggle('hidden', st !== 'chat');
  document.getElementById('sideXiPane').classList.toggle('hidden', st !== 'xi');
  if (st === 'xi') renderXiBuilder();
  if (st === 'chat') { renderChat(); markChatSeen(); }
}

initLobby();
