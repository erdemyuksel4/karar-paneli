// The files beside the log: one architecture map per project, one conversation per decision.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { dataDir } from './log.mjs';

const MAX_MESSAGES = 40;
const MAX_TEXT = 6000;

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};
const write = (folder, name, value) => {
  mkdirSync(join(dataDir, folder), { recursive: true });
  writeFileSync(join(dataDir, folder, `${name}.json`), JSON.stringify(value, null, 2));
};

const mapName = (project) =>
  `${basename(project).replace(/[^\w-]/g, '_')}-${createHash('sha1').update(project).digest('hex').slice(0, 8)}`;

export const mapFile = (project) => join(dataDir, 'haritalar', `${mapName(project)}.json`);
export const readMap = (project) => readJson(mapFile(project));

const isText = (value) => typeof value === 'string' && value.trim() !== '';

/** What is wrong with a map, in words Claude can act on. */
export function mapProblems(map) {
  if (!Array.isArray(map?.groups) || !map.groups.length) return ['groups boş ya da yok'];
  const problems = [];
  if (map.about !== undefined && !isText(map.about)) problems.push('about dolu bir metin olmalı');
  const modules = map.groups.flatMap((group) => {
    if (!isText(group.name) || !Array.isArray(group.modules)) problems.push('her grupta name ve modules olmalı');
    return Array.isArray(group.modules) ? group.modules : [];
  });
  const ids = modules.map((m) => m.id);
  for (const m of modules) {
    if (!/^[a-z0-9-]{1,24}$/.test(m.id ?? '')) problems.push(`"${m.id}": id yalnızca a-z, 0-9 ve - olabilir`);
    if (!isText(m.name) || !isText(m.does)) problems.push(`"${m.id}": name ve does dolu olmalı`);
    for (const used of m.uses ?? []) if (!ids.includes(used)) problems.push(`"${m.id}": uses içindeki "${used}" haritada yok`);
  }
  if (new Set(ids).size !== ids.length) problems.push('aynı id iki kez kullanılmış');
  return problems;
}

export function writeMap(project, map) {
  const problems = mapProblems(map);
  if (problems.length) throw new Error(problems.join('; '));
  write('haritalar', mapName(project), { project, at: new Date().toISOString(), about: map.about, groups: map.groups });
}

export const moduleIds = (map) => map?.groups.flatMap((group) => group.modules.map((m) => m.id)) ?? [];

const talkName = (name) => String(name).replace(/[^\w-]/g, '');

export function writeTalk(name, messages) {
  const kept = messages.slice(-MAX_MESSAGES).map((m) => ({ ...m, text: m.text.slice(0, MAX_TEXT) }));
  write('konusmalar', talkName(name), kept);
}

export const readTalk = (name) => readJson(join(dataDir, 'konusmalar', `${talkName(name)}.json`)) ?? [];
