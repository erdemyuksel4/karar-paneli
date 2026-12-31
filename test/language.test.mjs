import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missingFromWork, parse, RULE } from '../src/language.mjs';

const block = (body) => `Metin\n\n\`\`\`kayit\n${body}\n\`\`\`\n`;
const decision =
  'karar yayin "görüntü "işlemcide" hazırlanır"\n  hedef "h"\n  durum "d"\n  secilen "işlemci"\n  secenek "ekran kartı" "dolu"\n  secenek "sunucu" "ücretli"\n  neden "a: b"\n  arti "iyi"\n  eksi "kötü"\n  geri kolay\n  sor hayir';

test('the example in the rule is valid', () => {
  const parsed = parse(RULE);
  assert.deepEqual(parsed.problems, []);
  assert.deepEqual(missingFromWork(parsed), []);
  assert.equal(parsed.decisions.length, 1);
});

test('reads quotes inside a value and Turkish spellings', () => {
  const parsed = parse(block(decision.replace('arti', 'artı').replace('hayir', 'Hayır')));
  assert.deepEqual(parsed.problems, []);
  assert.deepEqual(parsed.decisions[0], {
    topic: 'yayin', title: 'görüntü "işlemcide" hazırlanır', goal: 'h', situation: 'd', choice: 'işlemci',
    options: [{ name: 'ekran kartı', why: 'dolu' }, { name: 'sunucu', why: 'ücretli' }], reason: 'a: b', pro: 'iyi', con: 'kötü', undo: 'kolay', asked: false,
  });
});

test('rejects a decision without a reason or with an unknown choice', () => {
  const parsed = parse(block(decision.replace('  neden "a: b"\n', '').replace('kolay', 'belki')));
  assert.equal(parsed.decisions.length, 0);
  assert.match(parsed.problems.join(), /kolay\|zor\|olmaz.*eksik: neden, geri/);
});

test('asks for another way that was possible', () => {
  const parsed = parse(block(decision.replace(/ {2}secenek .*\n/g, '')));
  assert.match(parsed.problems.join(), /eksik: secenek/);
});

test('ignores other fences and plain text', () => {
  assert.equal(parse('karar yok\n```text\nkarar yok\n```').found, false);
});

test('says what a finished piece of work lacks', () => {
  assert.deepEqual(missingFromWork(parse('Bitti.')), ['kayit bloğu yok']);
  const full = 'yapildi "x"\ndenendi "y"\nsenden yok\nkarar yok';
  assert.deepEqual(missingFromWork(parse(block(full))), []);
  assert.equal(missingFromWork(parse(block(full.replace('\nkarar yok', '')))).length, 1);
});
