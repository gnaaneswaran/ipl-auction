(() => {
const q = s => document.querySelector(s);
// header: invite beside title, sound and themes in the button row
const invite = q('header [onclick="openInviteModal()"]');
const row = invite.parentElement;
q('.brand').append(invite);
row.append(q('.floating-controls'));
// Up Next panel holds the player list and Shuffle
const pool = q('#poolList').parentElement; pool.id = 'poolCard';
document.body.append(pool);
const next = document.createElement('button');
next.className = 'btn btn-gold'; next.textContent = 'Up Next';
next.onclick = () => pool.classList.toggle('open');
row.prepend(next);
const close = document.createElement('button');
close.className = 'btn btn-outline'; close.textContent = 'Close';
close.onclick = () => pool.classList.remove('open');
pool.prepend(close, q('[onclick="shuffleCurrentSet()"]'));
// live bar whenever the main bidding box is out of sight
const bar = document.createElement('div'); bar.id = 'miniBar'; bar.className = 'hidden';
bar.innerHTML = '<div></div><button class="btn btn-bid-gold">Bid</button>';
bar.lastChild.onclick = () => placeMyBid();
document.body.append(bar);
setInterval(() => {
  const pl = state.pool[state.currentIndex], box = q('#stageContent .bid-box');
  const r = box && box.getBoundingClientRect();
  const seen = r && r.height && r.bottom > 0 && r.top < innerHeight && !pool.classList.contains('open');
  bar.classList.toggle('hidden', !pl || pl.status !== 'upcoming' || state.auctionEnded || !!seen);
  if (pl) bar.firstChild.innerHTML = `<strong>${pl.name} · ${state.clock}s</strong>${formatINR(state.currentBidL || pl.baseL)} ${state.currentLeader || ''}`;
  bar.lastChild.disabled = state.currentLeader === state.myTeam || state.passedTeams.has(state.myTeam);
}, 200);
// keep an open lineup dropdown from being redrawn under your finger
const drawXi = renderXiBuilder;
renderXiBuilder = function () {
  const a = document.activeElement;
  if (a && a.matches('#xiBuilderList select')) { a.onblur = () => setTimeout(renderXiBuilder); return; }
  drawXi();
};
document.addEventListener('change', e => { if (e.target.matches('.xi-slot-select')) e.target.blur(); }, true);

// other T20 stats (file made by build_extra_t20.py)
const extra = {};
fetch('extra_t20_2020_2026.csv').then(r => r.ok ? r.text() : '').then(t => {
  const [head, ...rows] = t.trim().split(/\r?\n/).map(l => l.split(','));
  rows.forEach(c => { const o = Object.fromEntries(head.map((h, i) => [h, c[i]])); (extra[o.player] ||= []).push(o); });
});
const WEIGHT = { 1: 1, 2: 0.9, 3: 0.75 };
function extraRating(name) {
  const era = (from, to) => {
    let pts = 0, m = 0;
    (extra[name] || []).filter(o => +o.season >= from && +o.season <= to).forEach(o => {
      pts += WEIGHT[o.tier] * (4 * o.matches + +o.runs + 4 * o.fours + 6 * o.sixes + 30 * o.wickets + 8 * o.catches);
      m += +o.matches;
    });
    return m ? pts / m : null;
  };
  const a = era(2023, 2026), b = era(2020, 2022);
  return a === null ? b : b === null ? a : 0.8 * a + 0.2 * b;
}
const iplRating = playerRating;
playerRating = function (p) {
  const i = iplRating(p), x = extraRating(p.name);
  if (x === null) return i;
  return i > 0 ? 0.75 * i + 0.25 * x : 0.85 * x;
};
// stats popup: pick IPL or any other league
q('#statsYear').insertAdjacentHTML('beforebegin', '<select id="statsComp" style="margin-bottom:8px"></select>');
const x = q('#statsClose'); x.textContent = '\u00d7'; x.className = 'x-close'; x.setAttribute('aria-label', 'Close');
const drawIpl = drawStats;
drawStats = function () {
  const comp = q('#statsComp').value, year = q('#statsYear').value;
  if (comp === 'IPL' || !comp) return drawIpl();
  const sum = {};
  (extra[statsPlayer.name] || []).filter(o => (comp === 'other' || o.competition === comp) && (year === 'all' || o.season === year)).forEach(o => {
    const s = sum[o.competition] ||= {};
    ['matches', 'runs', 'balls', 'outs', 'wickets', 'balls_bowled', 'runs_conceded', 'catches'].forEach(k => s[k] = (s[k] || 0) + +o[k]);
  });
  const d = (a, b, m = 1) => b ? (a * m / b).toFixed(1) : '-';
  q('#statsBody').innerHTML = Object.entries(sum).map(([c, s]) => `<div class="feed-section-label">${c}</div>` + cells([
    ['Matches', s.matches], ['Runs', s.runs], ['Average', d(s.runs, s.outs)], ['Strike Rate', d(s.runs, s.balls, 100)],
    ['Wickets', s.wickets], ['Economy', d(s.runs_conceded, s.balls_bowled, 6)], ['Catches', s.catches]])).join('') || '<p style="margin:14px 0">Did not play in this season.</p>';
};
q('#statsYear').onchange = q('#statsComp').onchange = () => drawStats();
const openIpl = openStats;
openStats = function (id) {
  q('#statsComp').value = '';
  openIpl(id);
  const list = extra[statsPlayer.name] || [], comps = [...new Set(list.map(o => o.competition))];
  const hasIpl = !!STATS[id];
  q('#statsComp').innerHTML = (hasIpl || !list.length ? '<option value="IPL">IPL</option>' : '') +
    (list.length ? '<option value="other">All other T20 leagues</option>' + comps.map(c => `<option>${c}</option>`).join('') : '');
  if (list.length) q('#statsRole').textContent = `${statsPlayer.role} · 2020-2026`;
  if (!hasIpl && list.length) q('#statsYear').value = 'all';
  drawStats();
};
// first lot only: tell people the name is clickable
const drawStage = renderLotStage;
renderLotStage = function () {
  drawStage();
  const name = q('#stageContent h2');
  if (name && state.pool.every(p => p.status === 'upcoming'))
    name.insertAdjacentHTML('afterend', '<div class="name-hint">Tap the player name to view stats</div>');
};
})();
