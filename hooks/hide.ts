// The kayit block is for the scripts. The stored reply keeps it, only the drawing leaves it out.
const BLOCK = /```kay[iı]t\b[\s\S]*?(?:```|$)/g;
/** The opening line while it is still being written. */
const OPENING = /```k(?:a(?:y(?:[iı]t?)?)?)?$/;

export function withoutBlock(text: string): string {
  const shown = text.replace(BLOCK, '').replace(OPENING, '');
  if (shown === text) return text;
  return shown.trim() ? shown.trimEnd() : 'Karar kaydı alındı.';
}
