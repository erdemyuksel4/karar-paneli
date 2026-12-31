import { expect, mock, test } from 'claude-code/testing';

const PANE = {
  plugin: 'karar-paneli',
  component: 'Pane',
  requestId: 'karar',
  props: {
    title: 'Karar',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const;
const decision = (id: number) => ({
  id,
  title: `Karar başlığı ${id}`,
  topic: 'ses',
  reason: 'neden metni',
  pro: 'a',
  con: 'kötü metni',
  undo: 'kolay',
  status: 'review',
  goal: 'hedef metni',
  choice: 'Seçtiğimiz',
  // An older decision has no other ways written down
  options: id === 1 ? undefined : [{ name: 'Başka yol', why: 'pahalıydı' }, { name: 'Üçüncü', why: 'yavaştı' }],
  module: id === 9 ? undefined : 'ses',
  stage: 'yazildi',
  talk: 'k1',
});
const GROUPS = [
  {
    name: 'Uygulama',
    modules: [
      { id: 'ses', name: 'Ses', does: 'Sesi taşır.', uses: ['ag'] },
      { id: 'ag', name: 'Ağ', does: 'Bağlanır.' },
      { id: 'uc', name: 'Uc', does: 'x', uses: ['ag'] },
      { id: 'dort', name: 'Dort', does: 'x', uses: ['ag'] },
    ],
  },
];

test('goes from the map to a module, a decision and its conversation', async ($, on) => {
  const events: unknown[] = [];
  const sent: string[] = [];
  const filled: string[] = [];
  const verbs: unknown[] = [];
  let groups = GROUPS;
  const decisions = [1, 2, 9].map(decision);
  on('command.register', () => ({ value: { command: 'karar' } }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  on('session.cwd', () => ({ value: '/' }));
  on('ui.open', () => ({ value: { isPlaced: true } }));
  on('prompt.submit', (_, e) => {
    sent.push(e.text);
    return { text: e.text };
  });
  on('prompt.fill', (_, e) => {
    filled.push(e.text);
    return { isFilled: true };
  });
  on('process.run', (_, e) => {
    const verb = e.argv[2];
    verbs.push([verb, e.init?.env?.KARAR_PANELI_ORNEK]);
    if (verb === 'event') {
      const event = JSON.parse(String(e.init?.stdin));
      events.push(event);
      const target = decisions.find((d) => d.id === event.decision);
      if (target) target.status = event.value ? 'done' : 'review';
    }
    const queue = decisions.filter((d) => d.status === 'review').map((d) => d.id).reverse();
    const talk = [{ who: 'user', text: 'kısık olsun' }, { who: 'claude', text: 'Olur.' }];
    const stdout = JSON.stringify(verb === 'talk' ? talk : { name: 'proje', about: 'proje açıklaması', groups, decisions, queue, files: [] });
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
  });

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true });
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' });
  const sees = async (text: RegExp) => (await ui.find({ type: 'Text', text })) !== undefined;

  // The first page says what the project is; a late decision leads to its module, not into itself
  expect(await sees(/proje açıklaması/)).toBe(true);
  await ui.press({ key: 'latest-1' });
  expect(await sees(/Sesi taşır/)).toBe(true);
  expect(await sees(/^neden metni$/)).toBe(false);
  await ui.press({ key: 'to-group' });
  await ui.press({ key: 'to-map' });
  expect(await sees(/başlığı 9/)).toBe(true);
  await ui.press({ key: 'module-yersiz' });
  expect(await sees(/başlığı 9/)).toBe(true);
  await ui.press({ key: 'to-group' });

  await ui.press({ key: 'group-Uygulama' });
  await ui.press({ key: 'module-ses' });
  expect(await sees(/Sesi taşır/)).toBe(true);
  expect(await sees(/yazıldı, henüz yayında değil/)).toBe(true);
  await ui.press({ key: 'to-ag' });
  expect(await sees(/henüz bir karar alınmadı/)).toBe(true);
  expect(await sees(/Değişirse şunlar etkilenir/)).toBe(true);
  await ui.press({ key: 'to-group' });
  await ui.press({ key: 'module-ses' });

  await ui.press({ key: 'row-2' });
  expect(await sees(/^kötü metni$/)).toBe(true);
  expect(await sees(/^neden metni$/)).toBe(true);
  await ui.press({ key: 'talk' });
  expect(await sees(/^kısık olsun$/)).toBe(true);
  await ui.press({ key: 'to-decision' });

  for (const text of [/^hedef metni$/, /^pahalıydı$/, /^seçildi$/]) expect(await sees(text)).toBe(true);

  // A question goes to the chat at once and leaves no thread behind
  await ui.press({ key: 'quick-Başka yol var mı?' });
  await ui.press({ key: 'write' });
  expect(sent[0]).toMatch(/^Karar 2: "Karar başlığı 2"[\s\S]*başka ne yapabilirdik/);
  expect(sent).toHaveLength(1);
  expect(filled).toEqual(['Karar 2: "Karar başlığı 2"\n\n']);

  // Agreeing opens what waits next in the module and can be taken back
  await ui.press({ key: 'agree' });
  await ui.press({ key: 'undo' });
  await ui.press({ key: 'agree' });
  expect(await sees(/^pahalıydı$/)).toBe(false);
  expect(events).toEqual([
    { type: 'ok', decision: 2, value: true },
    { type: 'ok', decision: 2, value: false },
    { type: 'ok', decision: 2, value: true },
  ]);
  await ui.press({ key: 'to-module' });
  await ui.press({ key: 'to-group' });
  await ui.press({ key: 'to-map' });
  await ui.press({ key: 'review' });
  expect(await sees(/başlığı 9/)).toBe(true);

  // The samples are asked for by the command and left by a button; a project without a map asks for one
  await $.command.run({
    command: 'karar',
    args: 'örnek',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 80 },
  });
  expect(verbs.at(-1)).toEqual(['samples', '1']);
  groups = [];
  await ui.press({ key: 'leave-samples' });
  expect(verbs.at(-1)).toEqual(['show', '']);
  await ui.press({ key: 'make-map' });
  expect(sent[1]).toMatch(/karar-paneli:harita/);
  await ui.unmount();
});

test('shows what another session of the project writes, and looks only while it is open', async ($, on) => {
  const clock = mock.clock(on);
  let isOpen = false;
  let size = 1;
  let shows = 0;
  const decisions = [decision(1)];
  on('command.register', () => ({ value: { command: 'karar' } }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  on('session.cwd', () => ({ value: '/' }));
  on('ui.open', () => ({ value: { isPlaced: true } }));
  on('ui.panes', () => ({
    value: isOpen ? [{ id: 'karar', title: 'Karar', isShown: true, isFocused: false, isPlaced: true }] : [],
  }));
  on('fs.stat', () => ({ value: { kind: 'file', size, mtimeMs: 1, isLink: false } }));
  on('process.run', () => {
    shows += 1;
    const stdout = JSON.stringify({ name: 'proje', about: '', groups: GROUPS, decisions, queue: [], files: ['/kayit.jsonl'] });
    return { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
  });

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true });
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' });
  await clock.advance(9000);
  expect(shows).toBe(1);

  isOpen = true;
  await clock.advance(3000);
  const before = shows;
  await clock.advance(9000);
  expect(shows).toBe(before);

  decisions.push(decision(2));
  size = 2;
  await clock.advance(3000);
  expect(shows).toBe(before + 1);
  expect(await ui.find({ type: 'Text', text: /başlığı 2/ })).toBeDefined();
  await ui.unmount();
});
