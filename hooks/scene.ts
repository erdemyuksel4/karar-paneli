// The small pictures of the map. They have no ground of their own and use colors that read on a
// light and a dark theme. Links stretch to the pane, so its width never has to be guessed.
import type { Module } from '../types';

export const HOT = '#f0883e';
export const LINK_HEIGHT = 34;
const DONE = '#2fa36b';
const CALM = '#8792a6';
export const LINK = '#8b7bff';

const hexagon = (r: number) =>
  [0, 1, 2, 3, 4, 5]
    .map((i) => (i * Math.PI) / 3 - Math.PI / 2)
    .map((a) => `${(24 + r * Math.cos(a)).toFixed(1)},${(24 + r * Math.sin(a)).toFixed(1)}`)
    .join(' ');

/** A module's sign: orange while decisions wait, green once all are seen; a general one has a second edge. */
export function sign(waiting: number, total: number, isGeneral: boolean): string {
  const color = waiting ? HOT : total ? DONE : CALM;
  const middle =
    !waiting && total
      ? `<path d="M18.5 24.5l4 4 7.5-8.5" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<circle cx="24" cy="24" r="4.5" fill="${color}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">
${isGeneral ? `<polygon points="${hexagon(22)}" fill="none" stroke="${color}" stroke-opacity=".5" stroke-width="1.5" stroke-linejoin="round"/>` : ''}
<polygon points="${hexagon(17)}" fill="${color}" fill-opacity=".14" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>${middle}</svg>`;
}

/** The links between two rows whose cells share the width evenly. */
export function links(above: Module[], below: Module[]): string {
  const center = (row: Module[], i: number) => ((i + 0.5) * 1000) / row.length;
  const paths = above.flatMap((from, i) =>
    below.flatMap((to, j) => {
      if (!from.uses?.includes(to.id)) return [];
      const [a, b, middle] = [center(above, i), center(below, j), LINK_HEIGHT / 2];
      return [`<path d="M${a} 0C${a} ${middle} ${b} ${middle} ${b} ${LINK_HEIGHT}"/>`];
    }),
  );
  return stretched(paths);
}

/** How a tree's cards fill the pane: while there is room they are large, then small, then they take more rows. */
export function fit(count: number, columns: number): { most: number; isSmall: boolean } {
  const large = Math.max(2, Math.floor(columns / 15));
  if (count <= large) return { most: large, isSmall: false };
  return { most: Math.min(10, Math.max(2, Math.floor(columns / 10))), isSmall: true };
}

/** The trunk's place in a tree of several rows, in thousandths of the width. Rows start right of it. */
const TRUNK = 10;
export const TRUNK_SHARE = 2;

/** What joins a row of the tree to the project. `share` is a card's width in percent. */
export function branches(count: number, share: number, isFirst: boolean, isLast: boolean): string {
  const isOnlyRow = isFirst && isLast;
  const left = isOnlyRow ? (1000 - count * share * 10) / 2 : TRUNK_SHARE * 10;
  const centers = Array.from({ length: count }, (_, i) => left + (i + 0.5) * share * 10);
  const middle = LINK_HEIGHT / 2;
  const ends = [...centers, ...(isFirst ? [500] : []), ...(isOnlyRow ? [] : [TRUNK])];
  const lines = [
    `M${Math.min(...ends)} ${middle}H${Math.max(...ends)}`,
    ...centers.map((x) => `M${x} ${middle}V${LINK_HEIGHT}`),
    ...(isFirst ? [`M500 0V${middle}`] : [`M${TRUNK} 0V${middle}`]),
    ...(isLast ? [] : [`M${TRUNK} ${middle}V${LINK_HEIGHT}`]),
  ];
  return stretched(lines.map((d) => `<path d="${d}"/>`));
}

/** A drawing as wide as the pane, whatever that is. */
const stretched = (paths: string[]) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${LINK_HEIGHT}" width="2000" height="${LINK_HEIGHT}" preserveAspectRatio="none"><style>path{fill:none;stroke:${LINK};stroke-width:2;vector-effect:non-scaling-stroke}</style>${paths.join('')}</svg>`;

/** Rows of modules, each below all that use it. Modules that use each other do not push one another on for ever. */
export function rowsOf(modules: Module[], most: number): Module[][] {
  const level = new Map(modules.map((m) => [m.id, 0]));
  for (let round = 1; round < modules.length; round++)
    for (const m of modules)
      for (const id of m.uses ?? []) {
        const next = (level.get(m.id) ?? 0) + 1;
        if (id !== m.id && next < modules.length && (level.get(id) ?? next) < next) level.set(id, next);
      }
  const levels: Module[][] = [];
  for (const m of modules) (levels[level.get(m.id) ?? 0] ??= []).push(m);
  return levels.flatMap((some) => {
    const count = Math.ceil(some.length / most);
    const size = Math.ceil(some.length / count);
    return Array.from({ length: count }, (_, i) => some.slice(i * size, (i + 1) * size));
  });
}
