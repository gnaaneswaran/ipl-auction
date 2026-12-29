// Player trading between human managers. The host tab validates and applies every move.
const TRADE_FROM_LOT = 25, TRADE_AFTER_MS = 20 * 60 * 1000;
Object.assign(state, { trades: [], notices: [], endedAt: 0 });

const baseEndAuction = endAuction;
endAuction = function () { if (!state.endedAt) state.endedAt = Date.now(); baseEndAuction(); };

function tradeOpen() {
  if (state.auctionEnded) return Date.now() < state.endedAt + TRADE_AFTER_MS;
  const resolved = state.pool.filter(p => p.status !== 'upcoming').length;
  return state.currentIndex >= 0 && resolved >= TRADE_FROM_LOT - 1;
}
const teamShort = id => TEAMS.find(t => t.id === id).short;
const squadPlayer = (team, id) => state.teams[team].players.find(p => p.id === id);
const label = p => `${p.name} (${formatINR(p.soldL)})`;
const note = (to, from, text) => state.notices = [...state.notices, { n: Date.now() + Math.random(), to, from, text }].slice(-40);

// Both squads after a swap, or a reason why the rules do not allow it
function swapResult(a, give, b, get) {
  const sum = l => l.reduce((n, p) => n + p.soldL, 0);
  const build = (team, out, inn) => {
    const t = state.teams[team], players = [...t.players.filter(p => !out.includes(p)), ...inn];
    const tier = (lo, hi) => players.filter(p => p.soldL >= lo && p.soldL <= hi).length;
    const next = { ...t, players, purseL: t.purseL + sum(out) - sum(inn),
      marqueeSpentL: players.filter(p => p.isMarquee).reduce((n, p) => n + p.soldL, 0),
      nonMarqueeSpentL: players.filter(p => !p.isMarquee).reduce((n, p) => n + p.soldL, 0),
      overseas: players.filter(p => p.nat === 'OS').length,
      tier20to30: tier(2000, Infinity), tier15to20: tier(1500, Infinity) };
    const bad = players.length > 25 ? '25 player limit' : next.purseL < 0 ? 'purse' : next.overseas > 8 ? 'overseas limit' : next.marqueeSpentL > 8000 ? '80 Cr marquee cap'
      : next.tier20to30 > 1 ? '20+ Cr limit' : next.tier15to20 > 4 ? '15+ Cr limit' : '';
    return bad ? { error: `${teamShort(team)} would break the ${bad}.` } : { next };
  };
  const x = build(a, [give], get), y = build(b, get, [give]);
  return x.error ? x : y.error ? y : { a: x.next, b: y.next };
}

function handleTrade(a) {
  if (!tradeOpen()) return;
  const me = a.team, t = state.trades.find(x => x.id === a.id);
  if (a.op === 'list') {
    const p = squadPlayer(me, a.pid);
    if (!p || state.trades.some(x => x.pid === a.pid && x.status !== 'closed' && x.status !== 'done')) return;
    state.trades = [...state.trades, { id: 't' + Date.now(), seller: me, pid: p.id, status: 'listed' }];
    note('*', me, `${teamShort(me)} put ${p.name} up for trade.`);
  } else if (!t) return;
  else if (a.op === 'withdraw' && t.seller === me && t.status !== 'done') t.status = 'closed';
  else if (a.op === 'interest' && t.seller !== me && t.status === 'listed') {   // one listing can get many offers
    const ids = [].concat(a.pid || []);
    if (!ids.length || !ids.every(i => squadPlayer(me, i)) || state.trades.some(x => x.parent === t.id && x.buyer === me && x.status === 'offer')) return;
    state.trades = [...state.trades, { id: 't' + Date.now(), parent: t.id, seller: t.seller, pid: t.pid, buyer: me, offer: ids, turn: t.seller, status: 'offer' }];
    note(t.seller, me, `${teamShort(me)} offered ${ids.map(i => squadPlayer(me, i).name).join(' + ')}.`);
  } else if (t.status === 'offer' && t.turn === me) {
    const other = me === t.seller ? t.buyer : t.seller;
    if (a.op === 'decline') { t.status = 'closed'; note(other, me, `${teamShort(me)} declined the trade.`); }
    else if (a.op === 'counter') {            // seller asks for, or buyer offers, another of the buyer's players
      const ids = [].concat(a.pid || []);
      if (!ids.length || !ids.every(i => squadPlayer(t.buyer, i))) return;
      t.offer = ids; t.turn = other;
      note(other, me, `${teamShort(me)} ${me === t.seller ? 'asked for' : 'offered'} ${ids.map(i => squadPlayer(t.buyer, i).name).join(' + ')} instead.`);
    } else if (a.op === 'accept') {
      const give = squadPlayer(t.seller, t.pid), get = t.offer.map(i => squadPlayer(t.buyer, i));
      if (!give || get.includes(undefined)) { t.status = 'closed'; return; }
      const r = swapResult(t.seller, give, t.buyer, get);
      if (r.error) { note(me, other, r.error); note(other, me, r.error); }
      else {
        state.teams[t.seller] = r.a; state.teams[t.buyer] = r.b;
        give.soldTo = t.buyer; get.forEach(p => p.soldTo = t.seller);
        delete (state.lineup[t.seller] || {})[give.id]; get.forEach(p => delete (state.lineup[t.buyer] || {})[p.id]);
        const moved = [give.id, ...get.map(p => p.id)];
        state.trades.forEach(x => { if (moved.includes(x.pid) || [].concat(x.offer || []).some(i => moved.includes(i))) x.status = 'closed'; });
        t.status = 'done'; 
        const diff = Math.abs(give.soldL - get.reduce((n, p) => n + p.soldL, 0)), paid = give.soldL > get.reduce((n, p) => n + p.soldL, 0) ? t.seller : t.buyer;
        const text = `Trade done: ${give.name} to ${teamShort(t.buyer)}, ${get.map(p => p.name).join(' + ')} to ${teamShort(t.seller)}. ${diff ? `${teamShort(paid)} receives ${formatINR(diff)}.` : 'No money changes hands.'}`;
        t.summary = text; note('*', '', text); addSystemMessage(text);
        renderMyPurse(); renderPool(); renderXiBuilder();
      }
    }
  }
  refreshTrade();
}

const trade = (op, id, sel) => act({ type: 'trade', op, id, pid: sel ? [...document.querySelectorAll(`#${sel} input:checked`)].map(i => i.value) : undefined });
const listPlayer = () => act({ type: 'trade', op: 'list', pid: document.getElementById('listSel').value });

let lastTradeHTML = '';
function renderTrade() {
  const me = state.myTeam, open = tradeOpen(), mine = state.teams[me].players;
  const left = state.auctionEnded ? Math.max(0, state.endedAt + TRADE_AFTER_MS - Date.now()) : 0;
  document.getElementById('tradeStatus').textContent = !open
    ? (state.auctionEnded ? 'The trade window has closed.' : `Trading opens when bidding starts for player ${TRADE_FROM_LOT}.`)
    : state.auctionEnded ? `Trade window closes in ${Math.floor(left / 60000)}m ${Math.floor(left / 1000) % 60}s.` : 'Trade window is open.';
  const opts = list => list.map(p => `<option value="${p.id}">${label(p)}</option>`).join('');
  const btn = (text, call, cls = 'btn-outline') => `<button class="btn ${cls}" style="padding:5px 11px;font-size:12px;" onclick="${call}">${text}</button>`;
  const name = (team, id) => { const p = state.pool.find(x => x.id === id); return p ? label(p) : id; };
  const picks = (id, list) => `<span class="picks" id="${id}">${list.map(p => `<label><input type="checkbox" value="${p.id}">${label(p)}</label>`).join('')}</span>`;
  const rows = [];
  if (open && mine.length) rows.push(`<div class="trade-row"><select id="listSel">${opts(mine)}</select>${btn('Put up for trade', 'listPlayer()', 'btn-trade')}</div>`);
  [...state.trades].reverse().forEach(t => {
    if (t.status === 'closed') return;
    if (t.status === 'done') return rows.push(`<div class="trade-row">${t.summary}</div>`);
    if (!open) return;
    if (t.status === 'listed') {
      const sent = state.trades.some(x => x.parent === t.id && x.buyer === me && x.status === 'offer');
      rows.push(`<div class="trade-row"><span><strong>${teamShort(t.seller)}</strong> listed ${name(t.seller, t.pid)}</span>${
        t.seller === me ? btn('Withdraw', `trade('withdraw','${t.id}')`)
        : sent ? '<span class="badge gold">Offer sent</span>'
        : mine.length ? `${picks('s' + t.id, mine)}${btn('Offer ticked players', `trade('interest','${t.id}','s${t.id}')`, 'btn-trade')}` : ''}</div>`);
    } else if (t.buyer === me || t.seller === me) {
      const others = state.teams[t.buyer].players.slice();
      rows.push(`<div class="trade-row"><span><strong>${teamShort(t.seller)}</strong> gives ${name(t.seller, t.pid)} for <strong>${teamShort(t.buyer)}</strong>'s ${[].concat(t.offer).map(i => name(t.buyer, i)).join(' + ')}</span>${
        t.turn !== me ? `<span class="badge gold">Waiting for ${teamShort(t.turn)}</span>`
        : btn('Accept', `trade('accept','${t.id}')`, 'btn-trade') + btn('Decline', `trade('decline','${t.id}')`, 'btn-danger')
          + (others.length ? `${picks('s' + t.id, others)}${btn(me === t.seller ? 'Decline and ask for this' : 'Decline and offer this', `trade('counter','${t.id}','s${t.id}')`)}` : '')}</div>`);
    }
  });
  const html = rows.join('') || '<div style="font-size:13px;color:var(--ink-muted);">No trades yet.</div>';
  if (html !== lastTradeHTML) document.getElementById('tradeContent').innerHTML = lastTradeHTML = html;
}

const seenKey = k => `ipl_${k}_${state.roomCode}_${state.myTeam}`;
const seen = k => Number(localStorage.getItem(seenKey(k)) || 0);
function badge(id, n) {
  const el = document.getElementById(id);
  el.textContent = n > 9 ? '9+' : n; el.classList.toggle('hidden', !n);
}
function markChatSeen() { localStorage.setItem(seenKey('chat'), Date.now()); badge('chatBadge', 0); }
function refreshTrade() {
  const onTrade = !document.getElementById('tab-trade').classList.contains('hidden');
  if (onTrade) { localStorage.setItem(seenKey('trade'), Date.now() + 1); renderTrade(); }
  const me = state.myTeam;
  badge('tradeBadge', onTrade ? 0 : state.notices.filter(x => x.n > seen('trade') && x.from !== me && (x.to === me || x.to === '*')).length);
  if (!document.getElementById('sideChatPane').classList.contains('hidden')) markChatSeen();
  else badge('chatBadge', state.chatMessages.filter(m => m.n > seen('chat') && m.from !== me).length);
}
function openTradeTab() { lastTradeHTML = ''; refreshTrade(); }
// Countdown, and refresh dropdowns as squads change
setInterval(() => {
  const el = document.getElementById('tab-trade');
  if (!el.classList.contains('hidden') && !el.contains(document.activeElement)) renderTrade();
}, 1000);
