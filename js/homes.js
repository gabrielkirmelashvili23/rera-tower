// Shared by the 3D page and the plain pages: language, words and drawn plans.
const LANG = typeof document === 'undefined' ? 'ka' : document.documentElement.lang;
export const KA = LANG === 'ka', tr = (en, ka) => (KA ? ka : en);
export const STATUS = { available: tr('Available', 'თავისუფალი'), booked: tr('Reserved', 'დარეზერვებული'), sold: tr('Sold', 'გაყიდული'), unknown: tr('Unknown', 'უცნობი') };
export const ROOM = { living: tr('Living room', 'მისაღები'), studio: tr('Studio', 'სტუდიო'), bedroom: tr('Bedroom', 'საძინებელი'), bathroom: tr('Bathroom', 'სააბაზანო'), wardrobe: tr('Wardrobe', 'გარდერობი'), hall: tr('Hall', 'ჰოლი'), balcony: tr('Balcony', 'აივანი') };
export const TYPE = (n) => n === 0 ? tr('Studio', 'სტუდიო') : tr(`${n} bedroom${n > 1 ? 's' : ''}`, `${n} საძინებელი`);
export const m2 = (n) => `${n.toLocaleString(KA ? 'ka-GE' : 'en-GB', { maximumFractionDigits: 2 })}\u00a0${KA ? 'მ²' : 'm²'}`;
export const homesOn = (inv, level) => inv.units.filter((u) => u.floor === String(level));
export const stamp = (inv) => { const [y, m, d] = inv.checkedAt.split('-'); return tr(`${+d} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}`, `${y} წლის ${+d} ${['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'][m - 1]}`); };
const R = (q, c) => `<rect class="${c}" x="${q[0]}" y="${q[1]}" width="${q[2] - q[0]}" height="${q[3] - q[1]}"/>`;
const rot = (p, w, h, inner) => `<g transform="translate(${p.x} ${p.y}) rotate(${-p.yaw}) scale(${(p.s || [1, 1]).join(' ')})">${inner || `<rect class="f" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="60"/>`}</g>`;
const SIZE = { bed180: [1800, 2000], bed160: [1600, 2000], bed100: [1000, 2000], sofa220: [2200, 865], armchair: [820, 820], table120: [1200, 800], table180: [1800, 900], chair: [430, 430], stool: [380, 380], coffee: [1000, 540], tv: [1500, 200], desk: [1100, 720], wc: [370, 600] };
// Drawn from our own floor data, not from the developer's artwork.
export function planSvg(a, { mini = false, label = '' } = {}) {
  const q = a.rooms.flatMap((r) => r.rects).concat(a.balcony), x0 = Math.min(...q.map((r) => r[0])) - 350, y0 = Math.min(...q.map((r) => r[1])) - 350, x1 = Math.max(...q.map((r) => r[2])) + 350, y1 = Math.max(...q.map((r) => r[3])) + 350;
  let s = a.balcony.map((r) => R(r, 'bal')).join('') + a.rooms.map((r, i) => `<g class="room ${r.kind}" data-room="${i}">${r.rects.map((k) => R([k[0] - 4, k[1] - 4, k[2] + 4, k[3] + 4], '')).join('')}</g>`).join('');
  s += a.block.slice(0, a.wallCount).map((r) => R(r, 'w')).join('') + a.glazing.map((g) => g.axis === 'h' ? `<path class="g" d="M${g.a} ${g.c}H${g.b}"/>` : `<path class="g" d="M${g.c} ${g.a}V${g.b}"/>`).join('');
  if (!mini) { for (const p of a.place) { if (p.m === 'tableRound') s += `<circle class="f" cx="${p.x}" cy="${p.y}" r="400"/>`; else if (p.m === 'tableDiamond') s += `<rect class="f" x="${p.x - 340}" y="${p.y - 340}" width="680" height="680" transform="rotate(45 ${p.x} ${p.y})"/>`; else if (p.m === 'nightstand') s += `<circle class="f" cx="${p.x}" cy="${p.y}" r="200"/>`; else if (p.m.startsWith('sofaL')) { const f = p.m === 'sofaLm' ? -1 : 1; s += `<g transform="translate(${p.x} ${p.y}) rotate(${-p.yaw}) scale(${f} 1)"><path class="f" d="M-900-1223H900V-423H-100V1223H-900Z"/></g>`; } else if (SIZE[p.m]) s += rot(p, ...SIZE[p.m]); }
    s += a.rooms.map((r) => `<text x="${r.spot[0]}" y="${r.spot[1]}"><tspan x="${r.spot[0]}">${ROOM[r.kind]}</tspan><tspan x="${r.spot[0]}" dy="330">${r.area.toFixed(1)} ${KA ? 'მ²' : 'm²'}</tspan></text>`).join(''); }
  return `<svg class="plan" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${s}</svg>`;
}
