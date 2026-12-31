// The pictures of a decision: its round mark, the signs of its report, and the band on top of a page.
import type { Decision } from '../types';

export type Mark = 'open' | 'waiting' | 'done';

const COLOR: Record<Mark, string> = { open: '#4f8cff', waiting: '#a679ff', done: '#2fbf71' };
const RISK: Record<string, string> = { zor: '#f5a524', olmaz: '#ff5c5c' };
const OLD = '#7f8a9e';

export const markOf = (d: Decision): Mark =>
  d.status === 'review' ? 'open' : d.status;

const STYLE = `<style>
.pulse{transform-box:fill-box;transform-origin:center;animation:pulse 2.2s ease-out infinite}
@keyframes pulse{0%{transform:scale(1);opacity:.55}80%,100%{transform:scale(1.9);opacity:0}}
text{font-family:'Segoe UI',system-ui,sans-serif;font-weight:600;text-anchor:middle}
@media (prefers-reduced-motion:reduce){.pulse{animation:none}.pulse{opacity:0}}
</style>`;

export function station(d: Decision): string {
  const mark = markOf(d);
  const color = d.replacedBy ? OLD : COLOR[mark];
  const risk = mark === 'done' ? undefined : RISK[d.undo];
  const pulse = mark === 'open' ? `<circle class="pulse" cx="26" cy="26" r="13" fill="${color}"/>` : '';
  const edge = risk ? `<circle cx="26" cy="26" r="17" fill="none" stroke="${risk}" stroke-width="2.5" stroke-dasharray="4 3"/>` : '';
  const inside =
    mark === 'done'
      ? '<path d="M20 26.5l4.2 4.2 8-8.6" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
      : `<text x="26" y="30.5" font-size="12.5" fill="#fff">${d.id}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52" width="52" height="52">${STYLE}${pulse}${edge}
<circle cx="26" cy="26" r="13" fill="${color}"/>${inside}</svg>`;
}

const GLYPH = {
  goal: '<circle cx="16" cy="16" r="8"/><circle cx="16" cy="16" r="3.2"/><path d="M16 5v4M16 23v4M5 16h4M23 16h4"/>',
  problem: '<path d="M16 7l10 17H6z"/><path d="M16 14v4.5M16 21.4v.2"/>',
  options: '<path d="M16 25v-7c0-4-7-3-7-9M16 18c0-4 7-3 7-9M6 12l3-4 3 4M20 12l3-4 3 4"/>',
  why: '<path d="M12 21c0-3-3-4-3-8a7 7 0 0 1 14 0c0 4-3 5-3 8zM13 25h6"/>',
  pro: '<path d="M8 16.5l5.5 5.5L24 11"/>',
  con: '<path d="M10 10l12 12M22 10L10 22"/>',
  undo: '<path d="M11 8l-5 5 5 5M6 13h12a6 6 0 0 1 0 12h-6"/>',
  chat: '<path d="M7 9h18v12H15l-5 4v-4H7z"/><path d="M12 15h.1M16 15h.1M20 15h.1"/>',
} as const;
const TINT: Record<keyof typeof GLYPH, [string, string]> = {
  goal: ['#8b7bff', '#5b4be0'],
  problem: ['#ffb648', '#e07a1f'],
  options: ['#5aa9ff', '#2f6fe0'],
  why: ['#ffd25a', '#e09a1f'],
  pro: ['#45cf87', '#1f9a5b'],
  con: ['#ff7d7d', '#d63f4c'],
  undo: ['#4fd0d6', '#1f8f9f'],
  chat: ['#f59a5a', '#d2603a'],
};
export type Icon = keyof typeof GLYPH;

/** A white sign on a colored tile. */
export const icon = (name: Icon): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${TINT[name][0]}"/><stop offset="1" stop-color="${TINT[name][1]}"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${GLYPH[name]}</g></svg>`;

export const BAND_HEIGHT = 84;
const BAND = { violet: ['#2a1f63', '#7a4bd8', '#f0883e'], blue: ['#10254f', '#2f6fe0', '#46d3c8'], green: ['#0d3b33', '#1f9a5b', '#b7e36a'], amber: ['#43210f', '#c8622a', '#ffc35a'], red: ['#3f1024', '#c23a4d', '#ff9a6b'] } as const;
export type Tone = keyof typeof BAND;

/** A band of linked, glowing hexagons. It fills any width; what does not fit is cut off at the sides. */
export function band(tone: Tone): string {
  const [dark, middle, light] = BAND[tone];
  const at = (i: number) => [40 + i * 78, 42 + 24 * Math.sin(i * 2.1), 9 + 6 * Math.abs(Math.sin(i * 1.7))] as const;
  const all = Array.from({ length: 21 }, (_, i) => at(i));
  const lines = all.flatMap(([x, y], i) =>
    [i + 1, i + 2].flatMap((j) => {
      const to = all[j];
      return to ? [`<path d="M${x} ${y.toFixed(1)}L${to[0]} ${to[1].toFixed(1)}"/>`] : [];
    }),
  );
  const cells = all.map(([x, y, r], i) => {
    const points = [0, 1, 2, 3, 4, 5]
      .map((k) => (k * Math.PI) / 3 - Math.PI / 2)
      .map((a) => `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`)
      .join(' ');
    const glow = i % 4 === 2 ? `<circle cx="${x}" cy="${y.toFixed(1)}" r="34" fill="url(#l)"/>` : '';
    return `${glow}<polygon points="${points}" fill="${i % 4 === 2 ? light : '#fff'}" fill-opacity="${i % 4 === 2 ? 0.9 : 0.12}" stroke="#fff" stroke-opacity=".55"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1640 ${BAND_HEIGHT}" width="1640" height="${BAND_HEIGHT}" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="b"><stop offset="0" stop-color="${dark}"/><stop offset=".5" stop-color="${middle}"/><stop offset="1" stop-color="${dark}"/></linearGradient><radialGradient id="l"><stop offset="0" stop-color="${light}" stop-opacity=".6"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient></defs><rect width="1640" height="${BAND_HEIGHT}" fill="url(#b)"/><g stroke="#fff" stroke-opacity=".28">${lines.join('')}</g>${cells.join('')}</svg>`;
}
