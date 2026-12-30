// Choosing a home on the floor seen from above. Used on the front page and on the page with all homes.
// Colours say it all: clear = available, amber = reserved, red = sold. Only available homes can be opened.
import { tr, TYPE, m2, ROOM, KA } from './homes.js';
import { still, phone, saved, ask } from './app.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], clamp = (v, a, b) => Math.min(b, Math.max(a, v)), KINDS = ['living', 'bedroom', 'bathroom'], pg = (n) => (KA ? n : 'en-' + n) + '.html';
export const FLOORS = [4, 17];
export const load = () => fetch('data/homes.json').then((r) => { if (!r.ok) throw new Error('homes ' + r.status); return r.json(); }).then((d) => d.homes.map(([n, f, s, st, b, t, i, c, own, rooms]) => ({ n, f, s, st, b, t, i, c, own, rooms })));
const icon = (s) => $(s).outerHTML;

export function chooser(root, H, { start = 12, onFloor, onHome, sheet = true } = {}) {
  const on = (f) => H.filter((h) => h.f === f), odo = $('.odo', root), wheel = $('.wheel', root), plan = $('.plan', root), turn = $('.turn', plan), tags = $('.tags', root), box = $('.planbox', root), card = $('.hsheet', root), W = +plan.dataset.w, HH = +plan.dataset.h, U = Object.fromEntries($$('.u', plan).map((g) => [g.dataset.s, g])), TG = Object.fromEntries($$('b', tags).map((b) => [b.dataset.t, b]));
  const cols = [0, 1].map(() => { const c = document.createElement('i'); c.innerHTML = Array.from({ length: 10 }, (_, d) => `<span>${d}</span>`).join(''); odo.append(c); return c; }); let F = 0, home = null, bed = '', wheeling = 0, wt;
  // on a phone the long floor stands upright, so every home is big enough for a thumb
  const upright = matchMedia('(max-width: 640px) and (orientation: portrait)'), pose = () => { const up = upright.matches; plan.setAttribute('viewBox', up ? `0 0 ${HH} ${W}` : `0 0 ${W} ${HH}`); if (up) turn.setAttribute('transform', `translate(${HH} 0) rotate(90)`); else turn.removeAttribute('transform'); box.style.setProperty('--ar', up ? HH / W : W / HH); for (const b of $$('b', tags)) { const x = +b.dataset.x, y = +b.dataset.y; b.style.left = (up ? 1 - y : x) * 100 + '%'; b.style.top = (up ? x : y) * 100 + '%'; } }; upright.addEventListener('change', pose); pose();
  const fits = (h) => bed === '' || h.b === +bed, open = (h) => !h.st && fits(h);
  // the sharp picture arrives after the first one is on screen
  { const im = $('image', plan), big = () => { if (box.clientWidth * devicePixelRatio < 1900 && !upright.matches) return; const i = new Image(); i.onload = () => im.setAttribute('href', im.dataset.big); i.src = im.dataset.big; }; new IntersectionObserver((e, o) => { if (e.some((q) => q.isIntersecting)) { o.disconnect(); big(); } }, { rootMargin: '200px' }).observe(box); }

  function show(h, by) {
    home = h; for (const [s, g] of Object.entries(U)) g.classList.toggle('sel', !!h && s === h.s); for (const [s, b] of Object.entries(TG)) b.classList.toggle('sel', !!h && s === h.s); onHome?.(h, by);
    if (!sheet) return; if (!h) { card.classList.remove('up'); card.innerHTML = `<p class="none">${bed === '' ? tr('Every home on this floor is taken. Try another floor.', 'ამ სართულზე ყველა ბინა დაკავებულია. სცადე სხვა სართული.') : tr('No such home on this floor. Try another floor.', 'ამ სართულზე ასეთი ბინა არ არის. სცადე სხვა სართული.')}</p>`; return; }
    const c = [0, 0, 0], total = (k) => h.rooms.filter((q) => q[0] === k).length, row = (a, b, k = '') => `<div class="${k}"><dt>${a}</dt><dd>${b}</dd></div>`, rows = h.rooms.map(([k, a]) => { const i = ++c[k]; return row((k === 0 && !h.b ? ROOM.studio : ROOM[KINDS[k]]) + (total(k) > 1 ? ' ' + i : ''), m2(a)); }).join('');
    card.innerHTML = `<button class="shut" type="button" aria-label="${tr('Close', 'დახურვა')}">${icon('#ask .shut .ic')}</button><figure><img src="assets/plan/u${h.s}-520.webp" srcset="assets/plan/u${h.s}-520.webp 520w, assets/plan/u${h.s}-1200.webp 1200w" sizes="(max-width: 640px) 80vw, 26rem" width="520" height="400" alt="${tr(`Home ${h.n} from above, with furniture`, `ბინა ${h.n} ზემოდან, ავეჯით`)}"></figure>
      <div class="info"><div class="ttl"><h3>${tr('Home', 'ბინა')} ${h.n}</h3><button class="save" type="button" aria-pressed="${saved.has(h.n)}" aria-label="${tr('Save this home', 'შეინახე ეს ბინა')}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15.200 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15.200 12 20 12 20Z"/></svg></button></div><p>${tr(`Floor ${h.f}`, `სართული ${h.f}`)}, ${TYPE(h.b)}</p>
      <dl>${row(tr('Total area', 'საერთო ფართი'), m2(h.t), 'sum')}${rows}${h.c ? row(ROOM.balcony, m2(h.c)) : ''}</dl>
      <div class="acts"><button class="btn" type="button" data-ask="${h.n}">${tr('Contact us', 'დაგვიკავშირდი')}</button><a class="btn quiet" href="${pg('tower')}#/r/${h.f}/plan/${h.s}">${tr('Walk in, 3D', 'შედი, 3D')}</a></div></div>`;
    if (by && phone.matches) card.classList.add('up'); if (!still) card.animate(by && phone.matches ? [{ translate: '0 40%', opacity: .4 }, { translate: '0 0', opacity: 1 }] : [{ opacity: .1, translate: '14px 0' }, { opacity: 1, translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  function paint() {
    const L = on(F), free = L.filter((h) => !h.st), fit = L.filter(open); $('.fsub', root).textContent = bed === '' ? tr(`${free.length} of 20 homes available`, `20-დან ${free.length} ბინა თავისუფალია`) : tr(`${fit.length} home${fit.length === 1 ? '' : 's'} like this on the floor`, `ასეთი ${fit.length} ბინაა სართულზე`);
    for (const h of L) { const g = U[h.s], ok = open(h), t = TG[h.s]; g.setAttribute('class', `u s${h.st}${ok ? '' : ' off'}${!h.st && !ok ? ' dim' : ''}`); if (ok) { g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', `${tr('Home', 'ბინა')} ${h.n}, ${TYPE(h.b)}, ${m2(h.t)}`); } else { g.removeAttribute('tabindex'); g.setAttribute('role', 'presentation'); g.removeAttribute('aria-label'); } t.innerHTML = ok ? `${h.n}<i>${m2(h.t)}</i>` : ''; t.className = ok ? 'on' : ''; }
    for (const b of $$('button', wheel)) { const n = on(+b.dataset.f).filter(open).length; $('small', b).textContent = n; b.classList.toggle('zero', !n); }
  }
  function floor(f, { first, pickHome, by } = {}) {
    f = clamp(f, ...FLOORS); const same = f === F; if (same && !pickHome) return; const dir = Math.sign(f - F) || 1; F = f;
    [Math.floor(f / 10), f % 10].forEach((d, i) => { const c = cols[i]; c.classList.toggle('no', i === 0 && d === 0); c.style.translate = `0 ${-d * 1.12}em`; c.classList.add('go'); setTimeout(() => c.classList.remove('go'), 380); }); $('.fno', root).textContent = f; $$('.step button', root).forEach((b) => { b.disabled = f === (+b.dataset.d > 0 ? FLOORS[1] : FLOORS[0]); }); paint();
    if (!first && !still && !same) box.animate([{ translate: `0 ${dir * -22}px`, opacity: .25 }, { translate: '0 0', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(.22,1,.36,1)' });
    for (const b of $$('button', wheel)) { const me = +b.dataset.f === f; b.setAttribute('aria-pressed', me); if (me && !wheeling) { const v = wheel.scrollHeight > wheel.clientHeight + 4; wheel.scrollTo({ left: b.offsetLeft - wheel.clientWidth / 2 + b.offsetWidth / 2, top: v ? b.offsetTop - wheel.clientHeight / 2 + b.offsetHeight / 2 : 0, behavior: first || still ? 'auto' : 'smooth' }); } }
    onFloor?.(f, first); const L = on(f).filter(open); show(pickHome ? L.find((h) => h.n === pickHome) || null : L.find((h) => home && h.s === home.s) || L[0] || null, by);
  }
  $('.step', root).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) floor(F + +b.dataset.d); }); wheel.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) floor(+b.dataset.f); });
  // turning the wheel with a thumb chooses the floor in the middle
  wheel.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') wheeling = 1; }); for (const t of ['touchend', 'pointerup', 'pointercancel']) wheel.addEventListener(t, () => { clearTimeout(wt); wt = setTimeout(() => { wheeling = 0; }, 700); }, { passive: true });
  wheel.addEventListener('scroll', () => { if (!wheeling || wheel.scrollWidth <= wheel.clientWidth + 4) return; const m = wheel.scrollLeft + wheel.clientWidth / 2, b = $$('button', wheel).reduce((a, c) => (Math.abs(c.offsetLeft + c.offsetWidth / 2 - m) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - m) ? c : a)); floor(+b.dataset.f); }, { passive: true });
  const hit = (e) => { const g = e.target.closest?.('.u.s0:not(.off)'); return g && on(F).find((h) => h.s === g.dataset.s); }; plan.addEventListener('click', (e) => { const h = hit(e); if (h) show(h, true); }); plan.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const h = hit(e); if (h) { e.preventDefault(); show(h, true); } } });
  const lit = (e) => { const h = hit(e); for (const [s, b] of Object.entries(TG)) b.classList.toggle('hot', !!h && s === h.s); }; plan.addEventListener('pointerover', lit); plan.addEventListener('focusin', lit); plan.addEventListener('pointerleave', lit); plan.addEventListener('focusout', lit);
  root.addEventListener('keydown', (e) => { const d = { PageUp: 1, PageDown: -1 }[e.key]; if (d) { e.preventDefault(); floor(F + d); } if (e.key === 'Escape') card.classList.remove('up'); });
  card.addEventListener('click', (e) => { if (e.target.closest('.shut')) card.classList.remove('up'); const s = e.target.closest('.save'); if (s && home) { saved.toggle(home.n); s.setAttribute('aria-pressed', saved.has(home.n)); dispatchEvent(new Event('saved')); } });
  addEventListener('saved', () => { const s = $('.save', card); if (s && home) s.setAttribute('aria-pressed', saved.has(home.n)); }); void ask;
  floor(start, { first: true });
  return { floor, show, filter(b) { bed = b; paint(); const L = on(F).filter(open); if (!L.length) { const f = [...Array(14)].map((_, i) => i + 4).sort((a, c) => Math.abs(a - F) - Math.abs(c - F)).find((q) => on(q).some(open)); if (f) return floor(f); } show(L.find((h) => home && h.n === home.n) || L[0] || null); }, find(n) { const h = H.find((q) => q.n === n); if (!h || h.st) return h ? false : null; if (bed !== '') { bed = ''; } floor(h.f, { pickHome: n, by: true }); return true; }, get F() { return F; }, get home() { return home; }, H };
}
