// The front page. Scrolling lets one day pass over the building: the sun goes where it really goes over this street in March.
// Under it you choose a floor on block 1 and a home on the floor seen from above.
import { tr } from './homes.js';
import { still, fine, phone } from './app.js';
import { chooser, load } from './chooser.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = (t) => t * t * (3 - 2 * t), G = window.gsap, ST = window.ScrollTrigger; G.registerPlugin(ST);

// ---------- smooth scroll with a mouse or trackpad; phones keep their own
let lenis = null; if (!still && fine) { lenis = new window.Lenis({ lerp: .12, wheelMultiplier: 1 }); lenis.on('scroll', ST.update); G.ticker.add((t) => lenis.raf(t * 1000)); G.ticker.lagSmoothing(0); }
const goTo = (y, now) => (lenis ? lenis.scrollTo(y, { immediate: now, duration: 1.5, easing: soft }) : scrollTo({ top: y, behavior: still || now ? 'auto' : 'smooth' }));

// ---------- one day. Five photographs of the same view lie on top of each other and fade with the clock
const day = $('.day'), sun = $('.sun'), inp = $('input', sun), out = $('output', sun), disc = $('.disc', sun), arc = $('.arc', sun), spot = $('.spot'), intro = $('.intro'), cap = $$('.hours p'), HOURS = { a: 7.85, b: 10.5, c: 14.5, d: 18.45, e: 19.75 }, T0 = 7.85, T1 = 19.75;
const pic = () => $$('.day .pic').find((p) => p.offsetWidth), sets = new Map(), path = await fetch('data/marks.json').then((r) => r.json()).then((d) => d.sun).catch(() => []);
const at = (h) => { let i = path.findIndex((q) => q[0] > h); if (i < 1) i = i < 0 ? path.length - 1 : 1; const a = path[i - 1], b = path[i], k = (h - a[0]) / (b[0] - a[0] || 1), m = (x, y) => x + (y - x) * k; return { alt: m(a[1], b[1]), az: m(a[2], b[2]), uv: a[3] && b[3] ? [m(a[3][0], b[3][0]), m(a[3][1], b[3][1])] : null }; };
async function layers() { const p = pic(); if (!p || sets.has(p)) return; const base = $('.sky', p), tall = p.classList.contains('tallp'), K = tall ? ['a', 'd', 'e'] : ['a', 'b', 'c', 'd', 'e'], L = [base]; sets.set(p, { K, L: null }); for (const k of K.slice(1)) { const i = new Image(); i.className = 'sky'; i.alt = ''; i.decoding = 'async'; i.sizes = base.sizes; i.srcset = base.srcset.replace(/(day|tall)_a/g, `$1_${k}`); i.src = base.src.replace(/(day|tall)_a/, `$1_${k}`); i.style.opacity = 0; L.push(i); } try { await Promise.all(L.slice(1).map((i) => i.decode())); } catch { sets.delete(p); return; } L.slice(1).reduce((q, i) => (q.after(i), i), base); sets.set(p, { K, L }); put(now); }
let now = T0, capk = ''; function put(h) {
  now = h; const S = sets.get(pic()), hh = Math.floor(h + 1e-6), mm = Math.floor((h - hh) * 60 / 5 + .01) * 5; out.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; inp.value = h; inp.setAttribute('aria-valuetext', out.textContent);
  if (S?.L) S.L.forEach((im, i) => { if (!i) return; const a = HOURS[S.K[i - 1]], b = HOURS[S.K[i]]; im.style.opacity = soft(clamp((h - a) / (b - a) * 1.3 - .15)); });
  const s = at(h), x = 10 + (s.az - 86) / 188 * 240, y = 84 - s.alt * 1.45; disc.setAttribute('cx', x); disc.setAttribute('cy', Math.min(y, 90)); disc.style.opacity = clamp((s.alt + 5) / 5, .35); disc.style.fill = s.alt > 18 ? '#fff0c4' : s.alt > 4 ? '#ffcf86' : '#ff8f57';
  // the sun itself, once it stands in front of the camera
  if (s.uv) { spot.style.left = s.uv[0] / 10 + '%'; spot.style.top = s.uv[1] / 10 + '%'; spot.style.opacity = clamp((h - 16.7) / .8) * clamp((18.9 - h) / .5); } else spot.style.opacity = 0;
  const p = (h - T0) / (T1 - T0), i = clamp(1 - p * 6); intro.style.opacity = i; intro.style.visibility = i < .02 ? 'hidden' : ''; intro.style.translate = `0 ${-p * 160}px`; const k = p < .16 ? '' : h < 12.4 ? 'b' : h < 16.6 ? 'c' : h < 19.1 ? 'd' : 'e'; if (k !== capk) { capk = k; for (const c of cap) c.classList.toggle('on', c.dataset.h === k); }
}
const trig = ST.create({ trigger: day, start: 'top top', end: 'bottom bottom', onUpdate: (t) => { if (!still) put(T0 + (T1 - T0) * clamp(t.progress * 1.04)); } }); if (still) day.classList.add('flat');
inp.addEventListener('input', () => { layers(); const h = +inp.value; if (still) return put(h); goTo(trig.start + (trig.end - trig.start) * (h - T0) / (T1 - T0) / 1.04, true); put(h); });
put(T0); addEventListener('scroll', layers, { once: true, passive: true }); const later = () => (window.requestIdleCallback || setTimeout)(layers, { timeout: 2500 }); if (document.readyState === 'complete') later(); addEventListener('load', () => { later(); ST.refresh(); if (location.hash === '#choose') goTo(top_('#choose'), true); }); const top_ = (s) => $(s).getBoundingClientRect().top + scrollY;
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const h = a.getAttribute('href'); if (h !== '#choose' && h !== '#place') return; e.preventDefault(); goTo(top_(h)); if (h === '#choose') setTimeout(() => $(h).focus({ preventScroll: true }), still ? 0 : 1550); });

// ---------- choosing: the building on the left, the floor from above on the right
const fin = $('.finder'), bands = $$('.tower .band'), H = await load().catch((e) => { fin.innerHTML = `<p class="none">${tr('The homes did not load. Reload the page or call us.', 'ბინები ვერ ჩაიტვირთა. განაახლე გვერდი ან დაგვირეკე.')}</p>`; throw e; });
const C = chooser(fin, H, { onFloor: (f) => bands.forEach((b) => b.classList.toggle('on', +b.dataset.f === f)) }); const tw = $('.tower'); tw.addEventListener('click', (e) => { const b = e.target.closest('.band'); if (b) C.floor(+b.dataset.f); });
if (fine) { tw.addEventListener('pointerover', (e) => { const b = e.target.closest('.band'); bands.forEach((o) => o.classList.toggle('hov', o === b)); }); tw.addEventListener('pointerleave', () => bands.forEach((o) => o.classList.remove('hov'))); }

// ---------- rooms open under the hand; on arrival they fan out
{ const fan = $('.fan'), A = $$('a', fan), open = (a) => A.forEach((x) => x.classList.toggle('open', x === a)); for (const a of A) { a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') open(a); }); a.addEventListener('focus', () => open(a)); a.addEventListener('click', (e) => { if (!a.classList.contains('open') && !phone.matches) { e.preventDefault(); open(a); } }); }
  if (!still && !phone.matches) G.from(A, { scrollTrigger: { trigger: fan, start: 'top 82%', once: true }, x: (i) => -i * innerWidth * .2, rotate: (i) => (i - 1) * -5, y: 60, duration: 1.1, stagger: .07, ease: 'expo.out', clearProps: 'transform' }); }

// ---------- the place: the camera settles, then a line runs to East Point
if (!still) {  G.fromTo('.route path', { '--off': 1 }, { '--off': 0, duration: 1.4, ease: 'power2.inOut', scrollTrigger: { trigger: '.place', start: 'top 35%', toggleActions: 'play none none reverse' } }); ST.create({ trigger: '.place', start: 'top 45%', onEnter: () => $('.place').classList.remove('wait'), onLeaveBack: () => $('.place').classList.add('wait') }); $('.place').classList.add('wait');  }
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { layers(); put(now); }, 150); });
document.body.classList.add('ready'); window.__front = { C, put, at, goTo, get hour() { return now; } };
