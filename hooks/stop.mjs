// Stop: records the kayit block, and asks for it once when work ended without one.
import { createHash } from 'node:crypto';
import { runHook } from '../src/hook.mjs';
import { missingFromWork, parse } from '../src/language.mjs';
import { append, readEvents, readSession, writeSession } from '../src/log.mjs';
import { changedFiles, findProject, fingerprint, toolsSince } from '../src/project.mjs';
import { buildState, isEnabled } from '../src/state.mjs';
import { moduleIds, readMap, writeTalk } from '../src/store.mjs';
import { lastTalk } from '../src/transcript.mjs';

const USUAL_TALK = 3;
const MAX_TALK = 15;

await runHook((input) => {
  const { session_id: id, cwd, transcript_path: transcript, stop_hook_active: active } = input;
  const project = findProject(cwd);
  if (!isEnabled(buildState(readEvents()), project)) return null;

  const session = readSession(id);
  const parsed = parse(input.last_assistant_message);
  const event = (type, data) => {
    const hash = createHash('sha1').update(JSON.stringify([id, session.offset, type, data]));
    return { type, project, ...data, key: hash.digest('hex').slice(0, 12) };
  };
  // Decisions about one conversation share its copy
  const saveTalk = (count) => {
    const name = createHash('sha1').update(JSON.stringify([id, session.offset, count])).digest('hex').slice(0, 12);
    writeTalk(name, lastTalk(transcript, count, input.last_assistant_message));
    return name;
  };
  const known = parsed.decisions.length ? moduleIds(readMap(project)) : [];
  const complete = ({ module, talk, ...decision }) => ({
    ...decision,
    ...(known.includes(module) && { module }), // Anything else waits on the map as unplaced
    talk: saveTalk(Math.min(talk ?? USUAL_TALK, MAX_TALK)),
  });
  const events = [
    ...parsed.decisions.map((d) => event('decision', complete(d))),
    ...parsed.answers.map((a) => event('answer', a)),
    ...parsed.stages.map((s) => event('place', s)),
  ];

  const tools = session.offset === undefined ? [] : toolsSince(transcript, session.offset);
  const worked = changedFiles(tools, session.before, tools.length ? fingerprint(cwd) : null);
  // After a request to fix the block, the reply may hold only the repaired part
  const missing = worked && !(session.asked && parsed.found) ? missingFromWork(parsed) : [];
  const problems = [...missing, ...parsed.problems];
  const blocks = String(input.last_assistant_message ?? '').match(/```kay[iı]t[\s\S]*?```/g) ?? [];
  if (blocks.length) events.push({ type: 'usage', project, chars: blocks.join('').length });
  if (parsed.report) {
    events.push(event('work', { ...parsed.report, noDecision: parsed.noDecision && !parsed.decisions.length }));
  }

  let output = null;
  if (problems.length && !session.asked && !active) {
    const reason = `karar-paneli: ${problems.join('; ')}. Yalnızca eksik ya da hatalı kısmı bir kayit bloğunda yaz, başka metin ekleme.`;
    writeSession(id, { ...session, asked: true });
    events.push({ type: 'usage', project, chars: reason.length });
    output = JSON.stringify({ decision: 'block', reason });
  } else if (problems.length) events.push(event('missing', { problems }));
  append(events);
  return output;
});
