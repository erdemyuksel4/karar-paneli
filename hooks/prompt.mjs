// UserPromptSubmit: notes where the turn starts and hands over new panel comments.
import { runHook } from '../src/hook.mjs';
import { append, readEvents, readSession, writeSession } from '../src/log.mjs';
import { fileSize, findProject, fingerprint } from '../src/project.mjs';
import { ruleFor } from '../src/rule.mjs';
import { buildState, isEnabled, pendingComments } from '../src/state.mjs';

await runHook(({ session_id: id, cwd, transcript_path: transcript }) => {
  const project = findProject(cwd);
  const state = buildState(readEvents());
  if (!isEnabled(state, project)) return null;
  const texts = [];
  // A session that was open while the plugin was installed has not seen the rule
  if (!readSession(id).rule) texts.push(ruleFor(project, state));
  const pending = pendingComments(state, project);
  if (pending) texts.push(pending.text);
  writeSession(id, { rule: true, offset: fileSize(transcript), before: fingerprint(cwd), asked: false });
  const output = texts.join('\n\n');
  append([
    ...(pending ? [{ type: 'delivered', comments: pending.ids }] : []),
    ...(output ? [{ type: 'usage', project, chars: output.length }] : []),
  ]);
  return output;
});
