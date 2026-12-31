// SessionStart: teaches Claude the decision language.
import { runHook } from '../src/hook.mjs';
import { append, readEvents, readSession, writeSession } from '../src/log.mjs';
import { findProject } from '../src/project.mjs';
import { ruleFor } from '../src/rule.mjs';
import { buildState, isEnabled } from '../src/state.mjs';

await runHook(({ session_id: id, cwd, source }) => {
  const project = findProject(cwd);
  const state = buildState(readEvents());
  if (!isEnabled(state, project)) return null;
  const session = readSession(id);
  if (source === 'resume' && session.rule) return null; // Still in the conversation
  writeSession(id, { ...session, rule: true });
  const rule = ruleFor(project, state);
  append([{ type: 'usage', project, chars: rule.length }]);
  return rule;
});
