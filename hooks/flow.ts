// What the map's order and links say about the project's parts.
import type { Group } from '../types';

/** A module that this many others use is a general one. */
const GENERAL_FROM = 3;

export function generalModules(groups: Group[]): Set<string> {
  const users = new Map<string, number>();
  for (const id of groups.flatMap((g) => g.modules.flatMap((m) => m.uses ?? []))) users.set(id, (users.get(id) ?? 0) + 1);
  return new Set([...users].filter(([, count]) => count >= GENERAL_FROM).map(([id]) => id));
}
