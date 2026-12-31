// What the pane shows and what its buttons do.
import { atom, read, update } from 'claude-code';
import type { EngineInterface } from 'claude-code';

import type { Decision, Message, Project, View } from '../types';

export type UserEvent = { type: 'ok'; decision: number; value: boolean };

/** Where decisions without a place on the map are shown. */
export const UNPLACED = 'yersiz';
const MAKE_MAP = 'Karar paneli için bu projenin mimari haritasını çıkar (karar-paneli:harita skill).';

const CLOSED = { selected: null, talk: null } as const;
const FRESH: View = { group: null, marked: null, module: null, ...CLOSED, isLong: false, agreed: null, note: '', sample: false };
const NONE: Project = { name: '', about: '', groups: [], decisions: [], queue: [], files: [] };

const project = atom({ plugin: 'karar-paneli', key: 'project' } as const, NONE, { shape: 'project-5' });
const view = atom({ plugin: 'karar-paneli', key: 'view' } as const, FRESH, { shape: 'view-10' });

export async function readPane($: EngineInterface): Promise<Project & { now: View }> {
  return { ...(await read($, project)), now: await read($, view) };
}

export async function change($: EngineInterface, part: Partial<View>) {
  await update($, view, (now) => ({ ...now, ...part }));
}

/** Runs the script in the session's folder, so every project has a map and decisions of its own. */
async function run($: EngineInterface, args: string[], event?: UserEvent): Promise<unknown> {
  const { sample } = await read($, view);
  const ran = await $.process.run(['node', `${$.plugin.root}/src/cli.mjs`, ...args], {
    cwd: await $.session.cwd(),
    env: { KARAR_PANELI_ORNEK: sample ? '1' : '' },
    stdin: event ? JSON.stringify(event) : '',
  });
  if (ran.exitCode !== 0) {
    await change($, { note: 'Olmadı, yeniden dene.' });
    throw new Error(ran.stderr.slice(0, 300));
  }
  return JSON.parse(ran.stdout);
}

export async function refresh($: EngineInterface): Promise<Project> {
  const all = (await run($, ['show'])) as Project;
  await update($, project, () => all);
  return all;
}

let seen = '';

/** Reads everything again when another session, or the browser, has written since the last look. */
export async function refreshIfChanged($: EngineInterface) {
  const { files } = await read($, project);
  const looks = files.map((file) => $.fs.stat(file).then((s) => `${s.size}:${s.mtimeMs}`, () => 'yok'));
  const now = [...files, ...(await Promise.all(looks))].join('|');
  if (now === seen) return;
  await refresh($);
  seen = now; // Only once it worked, so that a failure is tried again
}

async function record($: EngineInterface, event: UserEvent) {
  const all = (await run($, ['event'], event)) as Project;
  await update($, project, () => all);
}

/** Switches between the real and the made-up decisions. */
export async function showSamples($: EngineInterface, sample: boolean) {
  await update($, view, () => ({ ...FRESH, sample }));
  const all = (await run($, [sample ? 'samples' : 'show'])) as Project;
  await update($, project, () => all);
}

export async function openModule($: EngineInterface, module: string | null) {
  await change($, { ...CLOSED, group: null, marked: null, module, isLong: false, agreed: null, note: '' });
}

/** Opens the graph of a zone. */
export async function openGroup($: EngineInterface, group: string) {
  await openModule($, null);
  await change($, { group });
}

/** Goes to the module a decision belongs to and marks it there. */
export async function goTo($: EngineInterface, id: number, module: string) {
  await openModule($, module);
  await change($, { marked: id });
}

/** Opens a decision inside its module; a second press closes it. */
export async function openDecision($: EngineInterface, d: Decision) {
  const { now } = await readPane($);
  const selected = now.selected === d.id ? null : d.id;
  await change($, { ...CLOSED, module: d.module ?? UNPLACED, selected, agreed: null, note: '' });
}

/** Opens what waits next, preferring the module that is open. */
async function openNext($: EngineInterface, part: Partial<View>) {
  const { decisions, queue, now } = await readPane($);
  const waiting = queue.flatMap((id) => decisions.filter((d) => d.id === id));
  const next = waiting.find((d) => (d.module ?? UNPLACED) === now.module) ?? (now.module ? undefined : waiting[0]);
  const module = next ? (next.module ?? UNPLACED) : now.module;
  await change($, { ...CLOSED, module, selected: next?.id ?? null, ...part });
}

export async function reviewNext($: EngineInterface) {
  await openModule($, null);
  await openNext($, {});
}

export async function openTalk($: EngineInterface, name: string) {
  await change($, { talk: (await run($, ['talk', name])) as Message[] });
}

export async function agree($: EngineInterface, id: number) {
  await record($, { type: 'ok', decision: id, value: true });
  await openNext($, { agreed: id, note: 'Katıldın.' });
}

export async function takeBack($: EngineInterface, id: number) {
  await record($, { type: 'ok', decision: id, value: false });
  await change($, { ...CLOSED, selected: id, agreed: null, note: 'Karar yeniden sırada.' });
}

const about = (d: Decision) => `Karar ${d.id}: "${d.outcome ?? d.title}"\n\n`;

/** Sends a question about a decision to the chat, where Claude answers it. */
export async function askInChat($: EngineInterface, d: Decision, question: string) {
  await change($, { agreed: null, note: 'Sohbete gönderdim, cevap orada.' });
  void $.prompt.submit({ text: about(d) + question });
}

/** Puts the decision in the chat's message box, after what is typed there, for the user to finish. */
export async function writeInChat($: EngineInterface, d: Decision) {
  const { isFilled } = await $.prompt.fill({ text: about(d), mode: 'append' });
  await change($, {
    agreed: null,
    note: isFilled ? 'Karar mesaj kutunda, altına yazıp gönder.' : `Mesaj kutusuna koyamadım. Sohbete "Karar ${d.id}" yazıp sorabilirsin.`,
  });
}

/** Asks Claude for the map, as if the user had typed it. */
export async function askForMap($: EngineInterface) {
  await change($, { note: 'Claude haritayı çıkarıyor, bitince burada görünür.' });
  void $.prompt.submit({ text: MAKE_MAP });
}
