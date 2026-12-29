(() => {
const q = s => document.querySelector(s);
const logo = id => { const d = document.createElement('div'); d.innerHTML = teamLogoHTML(id, 'lg'); return d.querySelector('img')?.getAttribute('src') || ''; };
const lineupOf = id => { const m = state.lineup[id] || {}; return state.teams[id].players.filter(p => m[p.id]).map(p => [m[p.id], p]).sort((a, b) => a[0] - b[0]); };
// Up Next in the middle of the page
const next = [...document.querySelectorAll('header button')].find(b => b.textContent === 'Up Next');
next.classList.add('up-next-mid'); q('#liveLotCard').before(next);
document.body.insertAdjacentHTML('beforeend', '<div id="watermark"></div>');

// franchise cards: slot numbers and a lineup dropdown
const open = new Set();
const drawFr = renderFranchises;
renderFranchises = function () {
  drawFr();
  [...q('#franchisesGrid').children].forEach((card, i) => {
    const id = TEAMS[i].id, list = lineupOf(id);
    card.querySelectorAll('.squad-row > span').forEach(s => {
      const hit = list.find(([, p]) => s.textContent.trim().startsWith(p.name));
      if (hit) s.insertAdjacentHTML('afterbegin', `<span class="slot-no">#${hit[0]}</span>`);
    });
    card.insertAdjacentHTML('beforeend', `<details class="lineup-dd" ${open.has(id) ? 'open' : ''}><summary>Lineup (${list.length}/12)</summary>${list.map(([n, p]) => `<div><span class="slot-no">${n}</span>${p.name}</div>`).join('') || 'Not chosen yet'}</details>`);
    card.lastElementChild.ontoggle = e => e.target.open ? open.add(id) : open.delete(id);
  });
};

// squad images
const load = src => new Promise(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
async function image(teams, onlyXi, file) {
  const cols = Math.min(5, teams.length), W = 420;
  const data = teams.map(t => {
    const xi = lineupOf(t.id), used = new Set(xi.map(x => x[1].id));
    return { t, rows: [...xi.map(([n, p]) => `${n}. ${p.name}`), ...(onlyXi ? [] : ['', 'Others', ...state.teams[t.id].players.filter(p => !used.has(p.id)).map(p => `${p.name}  ${formatINR(p.soldL)}`)])] };
  });
  const H = 110 + 26 * Math.max(12, ...data.map(d => d.rows.length));
  const c = document.createElement('canvas'); c.width = cols * W; c.height = Math.ceil(teams.length / cols) * H;
  const g = c.getContext('2d');
  for (const [i, d] of data.entries()) {
    const x = (i % cols) * W, y = Math.floor(i / cols) * H, img = await load(logo(d.t.id));
    g.fillStyle = '#10141f'; g.fillRect(x, y, W, H);
    if (img) { const k = 340 / Math.max(img.width, img.height); g.globalAlpha = 0.12; g.drawImage(img, x + (W - img.width * k) / 2, y + (H - img.height * k) / 2, img.width * k, img.height * k); g.globalAlpha = 1; }
    g.fillStyle = '#FACC15'; g.font = 'bold 24px sans-serif'; g.fillText(d.t.name, x + 24, y + 44, W - 40);
    g.fillStyle = '#fff'; g.font = '18px sans-serif';
    (d.rows.length ? d.rows : ['Lineup not chosen']).forEach((r, n) => g.fillText(r, x + 24, y + 90 + n * 26, W - 40));
    g.strokeStyle = '#3a4256'; g.strokeRect(x, y, W, H);
  }
  const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = file; a.click();
}
downloadSquadImage = id => image([TEAMS.find(t => t.id === id)], false, `${id}-squad.png`);
const all = document.createElement('button');
all.className = 'btn btn-gold'; all.textContent = 'Download All Lineups'; all.style.marginBottom = '10px';
all.onclick = () => image(TEAMS, true, 'all-lineups.png');
q('#franchisesGrid').before(all);

let themed, sold, last = '';
setInterval(() => {
  if (state.myTeam && themed !== state.myTeam && !q('header').classList.contains('hidden')) {
    themed = state.myTeam; setTheme(themed.toLowerCase());
    q('#watermark').style.backgroundImage = `url("${logo(themed)}")`;
  }
  const now = state.pool.filter(p => p.status === 'sold');
  const fresh = sold ? now.filter(p => !sold.has(p.id)) : [];
  sold = new Set(now.map(p => p.id));
  if (fresh.length === 1) {
    q('#soldFx')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<div id="soldFx"><img src="${logo(fresh[0].soldTo)}" alt=""><b>SOLD</b><span>${fresh[0].name} · ${formatINR(fresh[0].soldL)}</span></div>`);
    setTimeout(() => q('#soldFx')?.remove(), 2700);
  }
  // redraw ranking and franchises as soon as a lineup or squad changes
  const sig = JSON.stringify([state.lineup, Object.values(state.teams).map(t => t.players.map(p => p.id))]);
  if (sig !== last) { last = sig; if (!q('#tab-franchises').classList.contains('hidden')) renderFranchises(); if (!q('#tab-analyzer').classList.contains('hidden')) renderAnalyzer(); }
}, 300);
})();
