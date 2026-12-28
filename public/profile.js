// Click any player name to see season-by-season stats
const BY_NAME = new Map(RAW_PLAYERS.map(p => [p.name, p]));
const NAME_RE = new RegExp('(' + [...BY_NAME.keys()].sort((a, b) => b.length - a.length)
  .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')');
const SKIP = 'script,style,select,option,button,textarea,.pname,#statsModal,#roomChatMessages';

function linkNames(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (NAME_RE.test(n.nodeValue) && !n.parentElement.closest(SKIP)) found.push(n);
  }
  found.forEach(n => {
    const frag = document.createDocumentFragment();
    n.nodeValue.split(NAME_RE).forEach((part, i) => {
      if (i % 2 === 0) return frag.append(part);
      const s = document.createElement('span');
      s.className = 'pname'; s.dataset.id = BY_NAME.get(part).id; s.textContent = part;
      frag.append(s);
    });
    n.replaceWith(frag);
  });
}

document.body.insertAdjacentHTML('beforeend', `<div id="statsModal" class="modal-backdrop hidden"><div class="card modal">
  <h3 class="serif" id="statsName"></h3><div id="statsRole" style="font-size:12px;color:var(--ink-muted);margin-bottom:10px;"></div>
  <select id="statsYear"></select><div id="statsBody"></div>
  <button class="btn btn-outline" id="statsClose">Close</button></div></div>`);
let statsPlayer = null;
const el = id => document.getElementById(id);
const ratio = (a, b, k = 1) => b ? (a * k / b).toFixed(2) : '-';
const cells = list => `<div class="stats-grid">${list.map(([k, v]) => `<div class="stat-cell"><div class="k">${k}</div><div class="v num">${v}</div></div>`).join('')}</div>`;

function drawStats() {
  const p = statsPlayer, data = STATS[p.id] || OTHER_STATS[p.id] || {}, year = el('statsYear').value;
  const rows = (year === 'all' ? Object.keys(data) : [year]).filter(y => data[y])
    .map(y => Object.fromEntries(STAT_COLS.map((c, i) => [c, data[y][i]])));
  if (!rows.length) {
    el('statsBody').innerHTML = `<p style="margin:14px 0;">${Object.keys(data).length ? 'Did not play in this season.' : 'No verified T20 stats loaded for this player yet.'}</p>`;
    return;
  }
  const t = Object.fromEntries(STAT_COLS.map(c => [c, rows.reduce((n, r) => n + r[c], 0)]));
  t.hs = Math.max(...rows.map(r => r.hs));
  const best = rows.reduce((a, r) => r.best_w > a.best_w || (r.best_w === a.best_w && r.best_r < a.best_r) ? r : a);
  const bat = cells([['Matches', t.matches], ['Runs', t.runs], ['Highest', t.hs], ['Average', ratio(t.runs, t.outs)],
    ['Strike Rate', ratio(t.runs, t.balls, 100)], ['50s', t.fifties], ['100s', t.hundreds], ['4s', t.fours], ['6s', t.sixes]]);
  const bowl = cells([['Matches', t.matches], ['Wickets', t.wickets], ['Best', t.wickets ? `${best.best_w}/${best.best_r}` : '-'],
    ['Economy', ratio(t.runs_conceded, t.bowl_balls, 6)], ['Average', ratio(t.runs_conceded, t.wickets)],
    ['Strike Rate', ratio(t.bowl_balls, t.wickets)], ['Overs', `${Math.floor(t.bowl_balls / 6)}.${t.bowl_balls % 6}`], ['Dot Balls', t.dots], ['Maidens', t.maidens]]);
  const isBowler = /bowler/i.test(p.role), isAll = p.role === 'All-rounder';
  el('statsBody').innerHTML = (isBowler ? '' : '<div class="feed-section-label">Batting</div>' + bat)
    + (isBowler || isAll ? '<div class="feed-section-label">Bowling</div>' + bowl : '');
}
function openStats(id) {
  statsPlayer = RAW_PLAYERS.find(p => p.id === id);
  const data = STATS[id] || OTHER_STATS[id] || {};
  el('statsName').textContent = statsPlayer.name;
  el('statsRole').textContent = `${statsPlayer.role} · ${OTHER_STATS[id] ? 'Domestic / other T20' : 'IPL'} 2020-2026`;
  el('statsYear').innerHTML = [2026, 2025, 2024, 2023, 2022, 2021, 2020].map(y => `<option value="${y}">${y}</option>`).join('') + '<option value="all">2020-2026 total</option>';
  el('statsYear').value = data[2026] ? '2026' : 'all';
  drawStats(); el('statsModal').classList.remove('hidden');
}
el('statsYear').onchange = drawStats;
el('statsClose').onclick = () => el('statsModal').classList.add('hidden');
document.addEventListener('click', e => {
  const n = e.target.closest('.pname');
  if (n) { e.stopPropagation(); openStats(n.dataset.id); }
}, true);
new MutationObserver(() => linkNames(document.querySelector('body'))).observe(document.body, { childList: true, subtree: true });
linkNames(document.body);
