// Turns the event log into what the panel and the hooks need to know.

/** Folds the events. Numbers come from the order, so writers never clash. */
export function buildState(events) {
  const decisions = [];
  const comments = [];
  const works = [];
  const usage = [];
  const disabled = new Set();
  const seen = new Set();
  for (const event of events) {
    const { type, key, ...rest } = event;
    if (key) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    if (type === 'decision') {
      decisions.push({ ...rest, id: decisions.length + 1, ok: false, thread: [] });
    } else if (type === 'work' || type === 'missing') {
      works.push({ ...rest, missing: type === 'missing' });
    } else if (type === 'usage') usage.push(rest);
    else if (type === 'project') disabled[event.enabled ? 'delete' : 'add'](event.project);
    else if (type === 'delivered') {
      for (const id of event.comments) if (comments[id - 1]) comments[id - 1].delivered = true;
    } else {
      const target = decisions[event.decision - 1];
      if (!target) continue;
      if (type === 'comment') {
        const comment = { who: 'user', id: comments.length + 1, text: event.text, at: event.at };
        comments.push(comment);
        target.thread.push(comment);
        target.ok = false;
      } else if (type === 'answer' && (!event.project || event.project === target.project)) {
        target.thread.push({ who: 'claude', text: event.text, at: event.at });
        if (event.outcome) target.outcome = event.outcome;
      } else if (type === 'place' && (!event.project || event.project === target.project)) {
        for (const field of ['module', 'stage', 'replaces', 'talk']) if (event[field]) target[field] = event[field];
      } else if (type === 'detail') {
        for (const field of ['goal', 'choice', 'options']) if (event[field]) target[field] = event[field];
      } else if (type === 'ok') target.ok = event.value;
    }
  }
  for (const decision of decisions) {
    const old = decisions[decision.replaces - 1];
    if (old && old !== decision && old.project === decision.project) old.replacedBy = decision.id;
  }
  for (const decision of decisions) {
    const last = decision.thread.at(-1);
    if (decision.ok || decision.replacedBy) decision.status = 'done';
    else if (last?.who === 'user') decision.status = 'waiting';
    else decision.status = last || !decision.asked ? 'review' : 'done';
  }
  const projects = [...new Set([...decisions, ...works, ...usage].map((x) => x.project))]
    .filter(Boolean)
    .map((path) => ({ path, name: path.split(/[\\/]/).at(-1), enabled: !disabled.has(path) }));
  return { decisions, works, usage, projects };
}

export const isEnabled = (state, project) =>
  state.projects.find((p) => p.path === project)?.enabled ?? true;

/** The comments Claude has not seen yet in this project, or null when there are none. */
export function pendingComments(state, project) {
  const ids = [];
  const lines = [];
  for (const decision of state.decisions) {
    if (decision.project !== project) continue;
    const fresh = decision.thread.filter((t) => t.who === 'user' && !t.delivered);
    if (!fresh.length) continue;
    lines.push(`${decision.id} "${decision.outcome ?? decision.title}" (neden: ${decision.reason})`);
    for (const comment of fresh) {
      ids.push(comment.id);
      lines.push(`  yorum: ${comment.text}`);
    }
  }
  if (!ids.length) return null;
  const intro =
    'Kullanıcının karar panelinde yazdığı yeni yorumlar. Son mesajındaki kayit bloğunda yanıtla: ' +
    'cevap <no> "...", karar değiştiyse altına sonuc "yeni hâli".';
  return { ids, text: `${intro}\n${lines.join('\n')}` };
}

/** What waits for the user: answers first, then what is hardest to undo, then the newest. */
export function reviewQueue(state, project) {
  const order = ['olmaz', 'zor', 'kolay'];
  return state.decisions
    .filter((d) => d.status === 'review' && d.project === project)
    .sort(
      (a, b) =>
        Number(b.thread.length > 0) - Number(a.thread.length > 0) ||
        order.indexOf(a.undo) - order.indexOf(b.undo) ||
        b.id - a.id,
    );
}
