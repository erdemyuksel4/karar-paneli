const VIEWS = { review: 'Sıradaki', waiting: 'Claude cevaplayacak', all: 'Bütün kararlar', works: 'Yapılan işler' };
const UNDO = {
  kolay: 'Kolay, istediğin zaman değiştiririz.',
  zor: 'Zor, sonradan değiştirmek çok iş çıkarır.',
  olmaz: 'Dönülemez.',
};
const UNDO_ORDER = ['olmaz', 'zor', 'kolay'];
const CHARS_PER_TOKEN = 2.5; // Rough value for Turkish text
const MONTH = 30 * 24 * 60 * 60 * 1000;

const drafts = {};
const skipped = new Set();
let copied = null; // The decision that was last copied for the chat
let view = 'review';
let project = '';
let topic = '';
let state = null;
let snapshot = '';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
};
const when = (iso) => new Date(iso).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
const projectName = (path) => state.projects.find((p) => p.path === path)?.name ?? '';

function warn(message) {
  $('alert').hidden = !message;
  $('alert').textContent = message;
}

async function load(event) {
  const options = event && {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(event),
  };
  try {
    const res = await fetch(event ? '/api/event' : '/api/state', options);
    if (!res.ok) throw new Error(String(res.status));
    const text = await res.text();
    if (text !== snapshot) {
      snapshot = text;
      state = JSON.parse(text);
      render();
    }
    warn(state.error ? `Kayıt betiği hata verdi (${when(state.error.at)}): ${state.error.message}` : '');
    return true;
  } catch {
    warn(event ? 'Kaydedilemedi. Yazdığın duruyor, yeniden dene.' : 'Panele ulaşılamıyor. Kararlar.cmd dosyasını yeniden aç.');
    return false;
  }
}

function facts(pairs) {
  const list = el('dl');
  for (const [name, value] of pairs) {
    if (value) list.append(el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: value })));
  }
  return list;
}

function message(entry) {
  const mine = entry.who === 'user';
  const delivery = mine ? (entry.delivered ? ', iletildi' : ', Claude\'a yazdığın sonraki mesajla iletilecek') : '';
  return el('div', { className: 'message' },
    el('b', { textContent: mine ? 'Sen' : 'Claude' }),
    entry.text,
    el('div', { className: 'dim', textContent: when(entry.at) + delivery }));
}

/** What the user pastes into a chat, so that Claude knows the decision without looking it up. */
function chatText(d) {
  const lines = [
    `Şu kararı konuşalım (karar ${d.id}, ${projectName(d.project)}): ${d.outcome ?? d.title}`,
    d.situation && `Durum: ${d.situation}`,
    `Neden: ${d.reason}`,
    `Kötü yanı: ${d.con}`,
    `Benim yorumum: ${drafts[d.id]?.trim() ?? ''}`,
  ];
  return lines.filter(Boolean).join('\n');
}

/** Opens a new session in the Claude desktop app with the text ready; the user sends it. */
const chatLink = (d) =>
  `claude://code/new?q=${encodeURIComponent(chatText(d))}&folder=${encodeURIComponent(d.project)}`;

async function copyForChat(d) {
  try {
    await navigator.clipboard.writeText(chatText(d));
    copied = d.id;
    render();
  } catch {
    warn('Kopyalanamadı. Yorumunu kutuya yazıp gönderebilirsin.');
  }
}

/** The comment box with the ways to answer; `extra` are the buttons before them. */
function composer(d, ...extra) {
  const box = el('textarea', {
    id: `comment-${d.id}`,
    value: drafts[d.id] ?? '',
    maxLength: 2000,
    placeholder: 'Anlamadığın yeri, itirazını ya da fikrini yaz',
    oninput: () => { drafts[d.id] = box.value; },
  });
  box.setAttribute('aria-label', 'Yorumun');
  const send = async () => {
    const text = box.value.trim();
    if (!text) return box.focus();
    const draft = drafts[d.id];
    delete drafts[d.id];
    if (!(await load({ type: 'comment', decision: d.id, text }))) drafts[d.id] = draft;
  };
  const link = el('a', { className: 'button', href: chatLink(d), textContent: 'Sohbet aç' });
  link.onclick = () => { link.href = chatLink(d); }; // With what was typed since
  return el('div', { className: 'composer' },
    box,
    el('div', { className: 'answers' },
      ...extra,
      el('button', { textContent: 'Yorumu gönder', onclick: send }),
      link),
    el('button', { className: 'quiet', textContent: 'Açık sohbete yapıştırmak için kopyala', onclick: () => copyForChat(d) }),
    copied === d.id && el('p', { className: 'dim', role: 'status', textContent: 'Kopyalandı. İstediğin sohbete yapıştır (Ctrl+V) ve gönder.' }));
}

function decisionBody(d) {
  return [
    facts([
      ['Durum neydi?', d.situation],
      ['Neden böyle?', d.reason],
      ['İyi yanı', d.pro],
      ['Kötü yanı', d.con],
      ['Geri dönmek', UNDO[d.undo]],
    ]),
    ...d.thread.map(message),
  ];
}

/** One decision at a time, with the three answers the user can give. */
function reviewCard(d, total) {
  const answered = d.thread.at(-1)?.who === 'claude';
  return el('article', { className: 'review' },
    el('div', { className: 'dim', textContent: `${total} karar kaldı, ${projectName(d.project)}, ${d.topic}` }),
    el('p', { className: 'lead', textContent: answered ? 'Claude yorumunu cevapladı:' : 'Claude sana sormadan şuna karar verdi:' }),
    el('h2', { textContent: d.outcome ?? d.title }),
    ...decisionBody(d),
    composer(d, el('button', { className: 'main', textContent: 'Katılıyorum', onclick: () => load({ type: 'ok', decision: d.id, value: true }) })),
    total > 1 && el('button', { className: 'quiet', textContent: 'Sonra bakarım', onclick: () => { skipped.delete(d.id); skipped.add(d.id); render(); } }));
}

const opened = new Set();

function decisionRow(d) {
  const mark = d.status === 'waiting' ? 'Cevap bekliyor' : d.status === 'review' ? 'Bakmadın' : d.ok ? 'Katıldın' : 'Sana soruldu';
  const row = el('details', { open: opened.has(d.id), ontoggle: () => opened[row.open ? 'add' : 'delete'](d.id) },
    el('summary', {},
      el('span', { textContent: d.outcome ?? d.title }),
      el('span', { className: 'dim', textContent: `${d.topic}, ${mark}` })),
    ...decisionBody(d),
    composer(d, d.ok && el('button', { textContent: 'Yeniden sıraya al', onclick: () => load({ type: 'ok', decision: d.id, value: false }) })));
  return row;
}

function workCard(w) {
  return el('article', {},
    el('h2', { textContent: w.missing ? 'Kayıt eksik kaldı' : w.done }),
    el('div', { className: 'dim', textContent: [projectName(w.project), when(w.at)].join(', ') }),
    w.missing
      ? el('p', { className: 'warn', textContent: w.problems.join('; ') })
      : facts([['Denendi', w.tested], ['Senden', w.todo], ['Karar', w.noDecision ? 'Claude karar yok dedi' : '']]));
}

function choice(label, all, options, value, onpick) {
  const select = el('select', { onchange: () => { onpick(select.value); render(); } },
    new Option(all, ''), ...options.map(([v, text]) => new Option(text, v)));
  select.setAttribute('aria-label', label);
  select.value = value;
  return select;
}

function render() {
  const focusId = document.activeElement?.tagName === 'TEXTAREA' ? document.activeElement.id : null;
  const caret = focusId && document.activeElement.selectionStart;
  const inProject = (x) => !project || x.project === project;
  const decisions = state.decisions.filter(inProject);
  const works = state.works.filter(inProject);
  const last = [...decisions, ...works].map((x) => x.at).sort().at(-1);
  const chars = state.usage
    .filter((u) => inProject(u) && Date.now() - new Date(u.at) < MONTH)
    .reduce((sum, u) => sum + u.chars, 0);
  $('summary').textContent = [
    last ? `Son kayıt: ${when(last)}` : 'Henüz kayıt yok',
    `son 30 gün yaklaşık ${Math.round(chars / CHARS_PER_TOKEN).toLocaleString('tr-TR')} token`,
  ].join(', ');

  const match = (d) => (key) => key === 'all' || d.status === key;
  const count = (key) => (key === 'works' ? works.length : decisions.filter((d) => match(d)(key)).length);
  $('views').replaceChildren(...Object.entries(VIEWS).map(([key, label]) => {
    const button = el('button', { textContent: `${label} (${count(key)})`, onclick: () => { view = key; render(); } });
    button.setAttribute('aria-pressed', String(view === key));
    return button;
  }));

  const topics = [...new Set(decisions.map((d) => d.topic))].sort((a, b) => a.localeCompare(b, 'tr'));
  if (view !== 'all' || !topics.includes(topic)) topic = '';
  const chosen = state.projects.length > 1 ? state.projects.find((p) => p.path === project) : state.projects[0];
  $('filters').replaceChildren(...[
    state.projects.length > 1 && choice('Proje', 'Bütün projeler', state.projects.map((p) => [p.path, p.name + (p.enabled ? '' : ' (kapalı)')]), project, (v) => { project = v; }),
    view === 'all' && choice('Konu', 'Bütün konular', topics.map((t) => [t, t]), topic, (v) => { topic = v; }),
    view === 'all' && chosen && el('button', {
      textContent: chosen.enabled ? 'Bu projede kapat' : 'Bu projede aç',
      onclick: () => load({ type: 'project', project: chosen.path, enabled: !chosen.enabled }),
    }),
  ].filter(Boolean));

  const listed = decisions.filter((d) => match(d)(view) && (!topic || d.topic === topic)).reverse();
  let cards;
  if (view === 'works') cards = works.map(workCard).reverse();
  else if (view === 'review') {
    // Answers first, then what is hardest to undo; what was put off goes last
    const later = [...skipped];
    const rank = (d) => [later.indexOf(d.id), d.thread.length ? 0 : 1, UNDO_ORDER.indexOf(d.undo)];
    listed.sort((a, b) => {
      const [x, y] = [rank(a), rank(b)];
      return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
    });
    const current = listed[0];
    cards = current ? [reviewCard(current, listed.length)] : [];
  } else cards = listed.map(decisionRow);
  const empty = view === 'review' ? 'Hepsine baktın. Claude yeni bir karar verince burada çıkar.' : 'Burada kayıt yok.';
  $('list').replaceChildren(...(cards.length ? cards : [el('p', { className: 'dim', textContent: empty })]));

  const box = focusId && $(focusId);
  if (box) {
    box.focus();
    box.setSelectionRange(caret, caret);
  }
}

load();
setInterval(() => { if (!document.hidden) load(); }, 4000);
