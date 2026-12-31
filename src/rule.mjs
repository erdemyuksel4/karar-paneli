// What Claude is told at the start: the language, this project's modules and what is not carried out yet.
import { RULE } from './language.mjs';
import { moduleIds, readMap } from './store.mjs';

const MAX_OPEN = 10;

export function ruleFor(project, state) {
  const parts = [RULE];
  const ids = moduleIds(readMap(project));
  if (ids.length) parts.push(`modul şunlardan biri: ${ids.join('|')}.`);
  else parts.push('Bu projenin haritası henüz yok, modul satırını yazma.');
  const open = state.decisions
    .filter((d) => d.project === project && d.stage && d.stage !== 'kullanimda' && !d.replacedBy)
    .slice(-MAX_OPEN);
  if (open.length) {
    const list = open.map((d) => `${d.id} "${d.outcome ?? d.title}" (${d.stage})`);
    parts.push(`Henüz kullanımda olmayan kararlar: ${list.join('; ')}.`);
  }
  return parts.join('\n');
}
