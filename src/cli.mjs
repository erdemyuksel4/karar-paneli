// The pane and the skill run this. It works on the project of the current folder.
//   show            the map, the decisions and the order they wait in
//   event           records the user's event given on stdin, then as show
//   samples         starts the made-up decisions over, then as show
//   talk <name>     the conversation kept for a decision
//   map             writes the map given on stdin
//   unplaced        the decisions without a module or a stage
//   detail          records [{ decision, goal, choice, options }] given on stdin, for older decisions
//   place           records [{ decision, module, stage }] given on stdin
import { basename } from 'node:path';
import { append, logFile, readEvents, resetSamples } from './log.mjs';
import { findProject } from './project.mjs';
import { sampleMap, samples, sampleTalk } from './samples.mjs';
import { buildState, reviewQueue } from './state.mjs';
import { mapFile, moduleIds, readMap, readTalk, writeMap, writeTalk } from './store.mjs';
import { toEvent } from './user-event.mjs';

const MAX_SHOWN = 300;
const STAGES = ['karar', 'yazildi', 'kullanimda'];
const [verb = 'show', argument] = process.argv.slice(2);
const project = findProject(process.cwd());
const print = (value) => process.stdout.write(JSON.stringify(value));

async function readInput() {
  let input = '';
  for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk;
  return JSON.parse(input.replace(/^\uFEFF/, ''));
}

function show() {
  const state = buildState(readEvents());
  const decisions = state.decisions.filter((d) => d.project === project).slice(-MAX_SHOWN);
  const queue = reviewQueue(state, project).map((d) => d.id);
  const map = readMap(project);
  const files = [logFile, mapFile(project)];
  print({ name: basename(project), about: map?.about ?? '', groups: map?.groups ?? [], decisions, queue, files });
}

const verbs = {
  show,
  async event() {
    const event = toEvent(await readInput(), buildState(readEvents()));
    if (!event) throw new Error('Kayıt kabul edilmedi');
    append([event]);
    show();
  },
  samples() {
    resetSamples(samples.map((e) => ({ ...e, project })));
    writeMap(project, sampleMap);
    writeTalk('ornek', sampleTalk);
    show();
  },
  talk: () => print(readTalk(argument)),
  async map() {
    writeMap(project, await readInput());
    process.stdout.write('Harita yazıldı.');
  },
  unplaced() {
    const open = buildState(readEvents()).decisions.filter((d) => d.project === project && !(d.module && d.stage));
    print(open.map(({ id, topic, title, outcome }) => ({ id, topic, title: outcome ?? title })));
  },
  async detail() {
    const { decisions } = buildState(readEvents());
    const isText = (value) => typeof value === 'string' && value.trim() !== '';
    const events = (await readInput()).map(({ decision, goal, choice, options }) => {
      const isGood =
        decisions[decision - 1]?.project === project && isText(goal) && isText(choice) &&
        Array.isArray(options) && options.length > 0 && options.every((o) => isText(o?.name) && isText(o?.why));
      if (!isGood) throw new Error(`Kabul edilmedi: ${JSON.stringify({ decision, choice })}`);
      return { type: 'detail', project, decision, goal, choice, options: options.map(({ name, why }) => ({ name, why })) };
    });
    append(events);
    process.stdout.write(`${events.length} kararın raporu tamamlandı.`);
  },
  async place() {
    const known = moduleIds(readMap(project));
    const { decisions } = buildState(readEvents());
    const events = (await readInput()).map(({ decision, module, stage, replaces }) => {
      const isOurs = decisions[decision - 1]?.project === project;
      if (!isOurs || (module && !known.includes(module)) || (stage && !STAGES.includes(stage))) {
        throw new Error(`Kabul edilmedi: ${JSON.stringify({ decision, module, stage })}`);
      }
      return { type: 'place', project, decision, module, stage, replaces };
    });
    append(events);
    process.stdout.write(`${events.length} karar yerleşti.`);
  },
};

if (!Object.hasOwn(verbs, verb)) throw new Error(`Bilinmeyen komut: ${verb}`);
await verbs[verb]();
