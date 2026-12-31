// Reads a session's transcript: what the user wrote and what Claude answered, without tools and code.
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

const MAX_TAIL_BYTES = 48 * 1024 * 1024;

const clean = (text) =>
  text
    .replace(/<system-reminder[\s\S]*?<\/system-reminder[^>]*>/g, '')
    .replace(/```kay[iı]t[\s\S]*?```/g, '')
    .replace(/<!-- reply[^>]*-->/g, '')
    .trim();

const textOf = (content) =>
  typeof content === 'string'
    ? content
    : (content ?? []).flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n');

/** The messages in transcript lines. Claude's notes while working are dropped, its last word in a turn stays. */
export function messagesIn(lines) {
  const messages = [];
  for (const line of lines) {
    if (!line.includes('"type":"user"') && !line.includes('"type":"assistant"')) continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue; // The first and the last line may be cut
    }
    if (entry.isMeta || entry.isSidechain || entry.isCompactSummary) continue;
    const isUser = entry.type === 'user' && (entry.origin ? entry.origin.kind === 'human' : typeof entry.message?.content === 'string');
    if (!isUser && entry.type !== 'assistant') continue;
    const text = clean(textOf(entry.message?.content));
    if (!text || text.startsWith('<')) continue;
    const message = { who: isUser ? 'user' : 'claude', text, at: entry.timestamp };
    if (!isUser && messages.at(-1)?.who === 'claude') messages[messages.length - 1] = message;
    else messages.push(message);
  }
  return messages;
}

/** The last `count` messages of the user with the answers to them. `reply` may not be in the file yet. */
export function lastTalk(path, count, reply) {
  let messages = [];
  let file;
  try {
    file = openSync(path, 'r');
    const { size } = fstatSync(file);
    const length = Math.min(size, MAX_TAIL_BYTES);
    const buffer = Buffer.alloc(length);
    readSync(file, buffer, 0, length, size - length);
    messages = messagesIn(buffer.toString('utf8').split('\n'));
  } catch {
    // No transcript: the reply alone is kept
  } finally {
    if (file !== undefined) closeSync(file);
  }
  const text = clean(reply ?? '');
  if (text) {
    if (messages.at(-1)?.who === 'claude') messages.pop();
    messages.push({ who: 'claude', text, at: new Date().toISOString() });
  }
  const starts = messages.flatMap((message, i) => (message.who === 'user' ? [i] : []));
  return messages.slice(starts.at(-count) ?? 0);
}
