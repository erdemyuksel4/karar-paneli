// What the user may write from a panel. Everything else is refused.
const MAX_COMMENT = 2000;

export function toEvent(body, state) {
  const { type, decision, text, value, project, enabled } = body ?? {};
  if (type === 'project') {
    const known = state.projects.some((p) => p.path === project);
    return known && typeof enabled === 'boolean' ? { type, project, enabled } : null;
  }
  if (!state.decisions[decision - 1]) return null;
  if (type === 'ok') return typeof value === 'boolean' ? { type, decision, value } : null;
  if (type !== 'comment' || typeof text !== 'string') return null;
  const clean = text.trim();
  return clean && clean.length <= MAX_COMMENT ? { type, decision, text: clean } : null;
}
