(() => {
const q = s => document.querySelector(s);
// Up Next sits beside Themes
const next = q('.up-next-mid');
next.classList.remove('up-next-mid');
q('header .floating-controls').after(next);
// Close and Shuffle in their own box
const tools = document.createElement('div');
tools.className = 'pool-tools';
const pool = q('#poolCard');
tools.append(...pool.querySelectorAll(':scope > button'));
pool.prepend(tools);
// tap outside the stats popup to close it
q('#statsModal').addEventListener('click', e => { if (e.target.id === 'statsModal') e.target.classList.add('hidden'); });

// iPhone-style opening: panels grow out of the spot you tapped
let tap = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener('pointerdown', e => tap = { x: e.clientX, y: e.clientY }, true);
const shown = el => el.getClientRects().length > 0;
const watch = (el, isModal) => {
  let was = shown(el);
  new MutationObserver(() => {
    const is = shown(el);
    if (is && !was && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = isModal ? el.querySelector('.modal') : el, r = t.getBoundingClientRect();
      t.animate([
        { transformOrigin: `${tap.x - r.left}px ${tap.y - r.top}px`, transform: 'scale(.15)', opacity: 0 },
        { transformOrigin: `${tap.x - r.left}px ${tap.y - r.top}px`, transform: 'scale(1)', opacity: 1 }
      ], { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1.05)' });
    }
    was = is;
  }).observe(el, { attributes: true, attributeFilter: ['class'] });
};
document.querySelectorAll('.modal-backdrop').forEach(m => watch(m, true));
document.querySelectorAll('#poolCard, #themePanelBody, section[id^="tab-"]').forEach(e => watch(e));
})();
