// Every page: menu, language, sliding highlights, small touches. The list of homes and the contact page too.
// Nothing a visitor types is sent anywhere. Saved homes stay in this browser only.
import { tr } from './homes.js';
import { pick } from './pick.js';
// nobody may show this site inside another page (the real host also says so in its headers)
if (window.top !== window.self) { document.documentElement.style.display = 'none'; throw new Error('framed'); }
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches, phone = matchMedia('(max-width: 599px), (max-height: 520px)');
const roomy = matchMedia('(min-width: 1000px) and (min-aspect-ratio: 27/20) and (min-height: 621px)'), top = $('.top'), rail = $('#rail'), rb = $('.railbtn'), isFront = document.body.classList.contains('p-index'), EASE = 'cubic-bezier(.22,1,.36,1)';

// ---------- the menu. On the front page it stands under the logo; scrolling sends it away to the left
let opened = false;
function place() { const first = isFront && scrollY < innerHeight * .12 && roomy.matches; if (first && opened) { opened = false; rail.classList.remove('sheet'); rb.setAttribute('aria-expanded', 'false'); } rail.classList.toggle('away', !first && !opened); rb.classList.toggle('off', first); }
const set = (on) => { opened = on; if (on) document.body.classList.remove('down'); rail.classList.toggle('sheet', on); rb.setAttribute('aria-expanded', on); place(); };
const L = $('.lang'), lang = (on) => { L.classList.toggle('open', on); $('button', L).setAttribute('aria-expanded', on); if (on) hl?.(); }; let hl = null;
rb.addEventListener('click', () => { set(!opened); if (opened) ($('[aria-current]', rail) || $('a', rail)).focus({ preventScroll: true }); }); $('button', L).addEventListener('click', () => lang(!L.classList.contains('open')));
document.addEventListener('pointerdown', (e) => { if (opened && !e.target.closest('#rail, .railbtn')) set(false); if (!e.target.closest('.lang')) lang(false); });
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (opened) { set(false); rb.focus(); } if ($('.lang.open')) { lang(false); $('.lang button').focus(); } });
rail.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });

// logo and icons turn white over pictures
const D = $$('[data-dark]'); let q = 0, y0 = scrollY; const day = $('.day'), look = () => { q = 0; if (Math.abs(scrollY - y0) > 8) { const stay = day ? day.offsetHeight - innerHeight * .9 : 120; document.body.classList.toggle('down', scrollY > y0 && scrollY > stay && !opened); y0 = scrollY; } document.body.classList.toggle('moved', scrollY > 30); { const dk = D.some((e) => { const r = e.getBoundingClientRect(); return r.top <= 46 && r.bottom > 46; }); top.classList.toggle('dark', dk); rb.classList.toggle('dark', dk); } place(); };
addEventListener('scroll', () => { q ||= requestAnimationFrame(look); }, { passive: true }); addEventListener('resize', look); phone.addEventListener('change', look); look();

// a highlight that slides from one item to the next
export function follow(box, at, tall) {
  const m = $('.mark', box), to = (el) => { box.classList.toggle('lit', !!el); if (!el) return; m.style.translate = tall ? `0 ${el.offsetTop}px` : `${el.offsetLeft}px 0`; if (!tall) m.style.width = el.offsetWidth + 'px'; };
  if (tall) { for (const t of ['pointerover', 'focusin']) box.addEventListener(t, (e) => to(e.target.closest('a') || at())); for (const t of ['pointerleave', 'focusout']) box.addEventListener(t, () => to(at())); } to(at()); return () => to(at());
}
follow(rail, () => $('[aria-current]', rail), true); hl = follow($('.langs'), () => $('.langs [aria-current]'), false);
// changing the language keeps the place where you are: same page, same home, same floor
$('.langs').addEventListener('click', (e) => { const x = e.target.closest('a'); if (!x) return; e.preventDefault(); if (x.hasAttribute('aria-current')) { lang(false); return; } location.href = x.getAttribute('href') + location.search + location.hash; });

// ---------- contact box: call, Messenger or email, with the chosen home already written in
const dlg = $('#ask'); export function ask(n) {
  const t = $('#askt'), m = $('.askm', dlg); t.textContent = n ? `${t.dataset.home} ${n}` : t.dataset.plain; m.href = mail(n); dlg.showModal(); }
const mail = (n) => `mailto:${$('.askm', dlg).dataset.mail}` + (n ? `?subject=${encodeURIComponent(tr(`Home ${n}, Rera Tower`, `ბინა ${n}, Rera Tower`))}&body=${encodeURIComponent(tr(`Hello,\n\nI am interested in home ${n}. What is the price and the payment plan?\n`, `გამარჯობა,\n\nმაინტერესებს ბინა ${n}. რა ღირს და როგორია გადახდის გრაფიკი?\n`))}` : '');
document.addEventListener('click', (e) => { const x = e.target.closest('[data-ask]'); if (x) { e.preventDefault(); ask(+x.dataset.ask || 0); } }); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

// the main button leans a little towards the cursor and springs back
if (fine && !still) for (const b of $$('.magnet')) { b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.transition = 'background-color .2s, color .2s, scale .34s'; b.style.translate = `${((e.clientX - r.left - r.width / 2) * .16).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * .26).toFixed(1)}px`; }); b.addEventListener('pointerleave', () => { b.style.transition = 'background-color .2s, color .2s, scale .34s, translate .5s cubic-bezier(.34,1.56,.64,1)'; b.style.translate = '0 0'; }); }

// numbers count up once
if (!still && !document.hidden) for (const n of $$('.count[data-n]')) { const to = +n.dataset.n, t0 = performance.now(), run = (t) => { const k = Math.min(1, (t - t0) / 1100); n.textContent = Math.round(to * (1 - (1 - k) ** 4)); if (k < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); }

// ---------- short message, with an undo when something was removed
let tt; export function toast(text, undo) { const t = $('.toast'); t.replaceChildren(document.createTextNode(text)); if (undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = tr('Undo', 'დაბრუნება'); b.onclick = () => { t.classList.remove('on'); undo(); }; t.append(b); } t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), undo ? 6000 : 2600); }

// ---------- saved homes: only numbers, only in this browser, checked every time they are read
const KEY = 'rera-saved', read = () => { try { const a = JSON.parse(localStorage[KEY] || '[]'); return Array.isArray(a) ? a.filter((n) => Number.isInteger(n) && n > 10 && n < 291).slice(0, 60) : []; } catch { return []; } };
export const saved = { list: read(), has(n) { return this.list.includes(n); }, toggle(n) { this.list = this.has(n) ? this.list.filter((v) => v !== n) : [...this.list, n]; try { localStorage[KEY] = JSON.stringify(this.list); } catch { /* private window */ } } };

// ---------- contact: the visitor's own mail program opens with the home already written in
const cf = $('#cf'); if (cf) {
  const s = cf.elements.home, m = $('#mail'), h = new URLSearchParams(location.search).get('home'); if (h && [...s.options].some((o) => o.value === h)) s.value = h;
  const run = () => { m.href = mail(s.value); }; pick(s); s.addEventListener('change', run); run(); cf.addEventListener('submit', (e) => e.preventDefault());
}
for (const b of $$('[data-copy]')) b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.classList.add('done'); toast(tr('Number copied', 'ნომერი დაკოპირდა')); setTimeout(() => b.classList.remove('done'), 2200); } catch { toast(b.dataset.copy); } });
