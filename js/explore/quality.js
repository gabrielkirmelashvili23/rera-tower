import { tr } from '../homes.js';
// Picture quality for every computer. Auto guesses from the graphics chip, then corrects itself by measuring.
// When it must save time, effects go first and sharpness last.
export const LEVELS = [
  { id: 'low', still: 28, sky: 512, box: 110, lods: [0, 26, 90], name: 'Low', dpr: 1, min: .8, shadow: 2048, samples: 0, post: 0, trees: 14, blobs: 350, frames: 600, reach: 620, drops: 900, small: true, tex: true },
  { id: 'medium', still: 56, sky: 1024, box: 140, lods: [22, 80, 220], name: 'Medium', dpr: 1.25, min: 1, shadow: 3072, samples: 2, post: 1, trees: 45, blobs: 1300, frames: 1800, reach: 950, drops: 2600, small: false, tex: true },
  { id: 'high', still: 110, sky: 2048, box: 170, lods: [60, 170, 400], name: 'High', dpr: 1.75, min: 1, shadow: 4096, samples: 4, post: 2, trees: 95, blobs: 3000, frames: 3600, reach: 950, drops: 6000, small: false, tex: true },
  { id: 'ultra', still: 200, sky: 2048, box: 190, lods: [110, 260, 620], name: 'Ultra', dpr: 2, min: 1.25, shadow: 4096, samples: 4, post: 2, trees: 220, blobs: 5200, frames: 6500, reach: 950, drops: 8000, small: false, tex: true },
];
export function chip() { try { const g = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), e = g?.getExtension('WEBGL_debug_renderer_info'), s = g ? String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : ''; g?.getExtension('WEBGL_lose_context')?.loseContext(); return s; } catch { return ''; } }
function guess(s) {
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4, touch = matchMedia('(pointer: coarse)').matches; let q = 1;
  if (/SwiftShader|llvmpipe|Basic Render|Software/i.test(s)) return 0;
  if (/RTX|Radeon (RX|Pro) ?[5-9]|\bRX ?[5-9]\d{3}|Arc\W+[AB]\d|Apple M\d/i.test(s)) q = 3; else if (/GTX|Quadro|Radeon RX|Apple/i.test(s)) q = 2; else if (/Intel/i.test(s)) q = /HD Graphics [2-5]\d{3}\b/i.test(s) ? 0 : 1; else if (/Adreno|Mali|PowerVR/i.test(s)) q = 1;
  if (mem <= 2 || cores <= 2) q = 0; else if (mem <= 4 || cores <= 4) q = Math.min(q, 1); return touch ? Math.min(q, 1) : q;
}
const KEY = 'quality', saved = (() => { try { return localStorage[KEY]; } catch { return null; } })();
export const gpu = chip();
const url = new URLSearchParams(location.search).get('q'), pick = LEVELS.findIndex((l) => l.id === (url || saved));
export const Q = { auto: pick < 0, level: pick < 0 ? guess(gpu) : pick, get v() { return LEVELS[this.level]; } };
// scene size is fixed at load, so a change of level reloads the page at the same place
export function choose(id) { try { if (id === 'auto') localStorage.removeItem(KEY); else localStorage[KEY] = id; } catch { /* private window */ } const u = new URL(location.href); u.searchParams.delete('q'); if (u.href !== location.href) location.replace(u); else location.reload(); }
export function control(el) { const m = document.getElementById('more'), s = document.getElementById('set'); if (m && s) { const set = (on) => { s.classList.toggle('open', on); m.setAttribute('aria-expanded', on); }; m.addEventListener('click', () => set(!s.classList.contains('open'))); document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#set,#more')) set(false); }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && s.classList.contains('open')) { set(false); m.focus(); e.stopImmediatePropagation(); } }, true); }
  if (!el) return; el.innerHTML = `<option value="auto">${tr('Auto', 'ავტო')}</option>` + LEVELS.map((l) => `<option value="${l.id}">${tr(l.name, { low: 'დაბალი', medium: 'საშუალო', high: 'მაღალი', ultra: 'ულტრა' }[l.id] || l.name)}</option>`).join(''); el.value = Q.auto ? 'auto' : Q.v.id; el.addEventListener('change', () => choose(el.value)); }
