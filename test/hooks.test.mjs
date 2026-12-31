// Runs the real hook scripts against a temporary git project and log.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dir = mkdtempSync(join(tmpdir(), 'karar-'));
const cwd = join(dir, 'proje');
const transcript = join(dir, 't.jsonl');
process.env.KARAR_PANELI_DIR = join(dir, 'veri');
const { append, readError, readEvents } = await import('../src/log.mjs');
const { buildState } = await import('../src/state.mjs');
const { readTalk } = await import('../src/store.mjs');
after(() => rmSync(dir, { recursive: true, force: true }));

execFileSync('git', ['init', '-q', cwd]);
writeFileSync(transcript, '');
const run = (name, extra = {}) =>
  execFileSync('node', [join(root, 'hooks', `${name}.mjs`)], {
    input: JSON.stringify({ session_id: 's1', cwd, transcript_path: transcript, ...extra }),
    encoding: 'utf8',
  });
const shell = () => {
  const content = [{ type: 'tool_use', name: 'Bash', input: {} }];
  appendFileSync(transcript, JSON.stringify({ message: { content } }) + '\n');
};
const state = () => buildState(readEvents());
const say = (body) => ({ last_assistant_message: 'Olur.\n```kayit\n' + body + '\n```' });
const decision = 'karar ses "kısık başlar"\n  hedef "h"\n  durum "d"\n  secilen "kısık"\n  secenek "açık" "çok ses"\n  neden "n"\n  arti "a"\n  eksi "e"\n  geri kolay\n  sor hayir';

test('a whole conversation', () => {
  assert.match(run('start', { source: 'startup' }), /kayit/);
  assert.equal(run('start', { source: 'resume' }), '');

  // Chat needs no block, and neither does a shell command that changes nothing
  assert.equal(run('prompt'), '');
  shell();
  assert.equal(run('stop', { last_assistant_message: 'Merhaba' }), '');

  // Work without a block is asked for once, then recorded
  run('prompt');
  shell();
  writeFileSync(join(cwd, 'a.txt'), 'x');
  const blocked = JSON.parse(run('stop', { last_assistant_message: 'Bitti' }));
  assert.equal(blocked.decision, 'block');
  const said = (type, text, origin) => JSON.stringify({ type, origin, message: { content: [{ type: 'text', text }] } }) + '\n';
  appendFileSync(transcript, said('user', '<system-reminder>x</system-reminder>kısık olsun', { kind: 'human' }) + said('assistant', 'Bakıyorum'));
  const work = say(`yapildi "x"\ndenendi "y"\nsenden yok\n${decision}`);
  assert.equal(run('stop', { ...work, stop_hook_active: true }), '');
  run('stop', { ...work, stop_hook_active: true });
  assert.equal(state().decisions.length, 1);
  assert.equal(state().works.length, 1);

  // The conversation is kept with the decision, without the block itself
  const { talk } = state().decisions[0];
  assert.deepEqual(readTalk(talk).map((m) => [m.who, m.text]), [['user', 'kısık olsun'], ['claude', 'Olur.']]);

  assert.deepEqual(state().decisions[0].options, [{ name: 'açık', why: 'çok ses' }]);

  // Placing on the map and a later stage
  const cli = (verb, input) => execFileSync('node', [join(root, 'src', 'cli.mjs'), verb], { cwd, input: JSON.stringify(input ?? ''), encoding: 'utf8', stdio: 'pipe' });
  const module = { id: 'ses', name: 'Ses', does: 'x' };
  assert.throws(() => cli('map', { groups: [{ name: 'g', modules: [{ ...module, uses: ['yok'] }] }] }));
  cli('map', { groups: [{ name: 'g', modules: [module] }] });
  assert.throws(() => cli('place', [{ decision: 1, module: 'yok' }]));
  cli('place', [{ decision: 1, module: 'ses', stage: 'yazildi' }]);
  assert.match(run('start', { source: 'startup', session_id: 's3' }), /biri: ses\.[\s\S]*1 "kısık başlar" \(yazildi\)/);
  cli('detail', [{ decision: 1, goal: 'yeni hedef', choice: 'c', options: [{ name: 'o', why: 'w' }] }]);
  assert.equal(state().decisions[0].goal, 'yeni hedef');
  assert.throws(() => cli('detail', [{ decision: 1, goal: 'x', choice: 'c', options: [] }]));
  run('prompt');
  run('stop', say(`asama 1 kullanimda\n${decision.replace('kısık', 'açık')}\n  modul ses\n  yerine 1`));
  assert.deepEqual([state().decisions[0].stage, state().decisions[0].replacedBy], ['kullanimda', 2]);
  assert.equal(JSON.parse(cli('show')).decisions[1].module, 'ses');

  // Never asks twice; the panel shows the gap instead
  run('prompt');
  shell();
  writeFileSync(join(cwd, 'b.txt'), 'x');
  assert.match(run('stop', { last_assistant_message: 'Bitti' }), /block/);
  assert.equal(run('stop', { last_assistant_message: 'Bitti', stop_hook_active: true }), '');
  assert.equal(state().works.at(-1).missing, true);

  // A comment is handed over once, and only in its own project
  append([{ type: 'comment', decision: 2, text: 'istemem' }]);
  assert.equal(state().decisions[1].status, 'waiting');
  assert.doesNotMatch(run('prompt', { cwd: dir, session_id: 's2' }), /istemem/);
  assert.match(run('prompt'), /yorum: istemem/);
  assert.equal(run('prompt'), '');
  run('stop', say('cevap 2 "haklısın"\n  sonuc "açık başlar"'));
  assert.equal(state().decisions[1].outcome, 'açık başlar');
  assert.equal(state().decisions[1].status, 'review');

  // A project that was turned off stays silent
  append([{ type: 'project', project: state().decisions[1].project, enabled: false }]);
  assert.equal(run('start', { source: 'startup' }), '');
  assert.equal(readError(), null);
});
