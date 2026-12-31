// Append-only event log, so hooks and the panel can write at the same time.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const realDir = process.env.KARAR_PANELI_DIR || join(homedir(), '.karar-paneli');
// The made-up decisions never mix with the real ones
const isSample = process.env.KARAR_PANELI_ORNEK === '1';
export const dataDir = isSample ? join(realDir, 'ornek') : realDir;
export const logFile = join(dataDir, 'kayit.jsonl');
const errorFile = join(dataDir, 'son-hata.json');
const sessionFile = (id) => join(dataDir, 'oturumlar', `${String(id).replace(/[^\w-]/g, '')}.json`);

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

export function append(events) {
  if (!events.length) return;
  mkdirSync(dataDir, { recursive: true });
  const at = new Date().toISOString();
  appendFileSync(logFile, events.map((e) => JSON.stringify({ at, ...e }) + '\n').join(''), 'utf8');
}

/** Starts the sample log over. Does nothing to the real one. */
export function resetSamples(events) {
  if (!isSample) throw new Error('Yalnızca örnek kayıtlar sıfırlanabilir');
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(logFile, '');
  append(events);
}

export function readEvents() {
  if (!existsSync(logFile)) return [];
  return readFileSync(logFile, 'utf8')
    .split('\n')
    .flatMap((line) => {
      try {
        return line.trim() ? [JSON.parse(line)] : [];
      } catch {
        return []; // A half-written line must not hide the rest
      }
    });
}

export const readSession = (id) => readJson(sessionFile(id)) ?? {};

export function writeSession(id, value) {
  mkdirSync(join(dataDir, 'oturumlar'), { recursive: true });
  writeFileSync(sessionFile(id), JSON.stringify(value));
}

export const readError = () => readJson(errorFile);

export function writeError(error) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(errorFile, JSON.stringify({ at: new Date().toISOString(), message: String(error?.message ?? error) }));
}
