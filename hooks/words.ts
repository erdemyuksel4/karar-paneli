// The words the pane shows for what the log stores.
import type { Decision } from '../types';

const UNDO: Record<string, { label: string; color: string; text: string }> = {
  kolay: { label: 'Kolay değişir', color: 'success', text: 'Kolay. Fikrini değiştirirsen çabuk düzeltiriz.' },
  zor: { label: 'Zor değişir', color: 'warning', text: 'Zor. Sonradan değiştirmek çok iş çıkarır.' },
  olmaz: { label: 'Geri dönüşü yok', color: 'error', text: 'Dönülemez. Bunu dikkatle oku.' },
};
export const QUICK: [string, string][] = [
  ['Daha basit anlat', 'Bunu anlamadım. Günlük hayattan bir örnekle, daha basit anlat.'],
  ['Başka yol var mı?', 'Bunun yerine başka ne yapabilirdik? Seçenekleri kısaca karşılaştır.'],
  ['Bana etkisi ne?', 'Bu karar beni ve arkadaşlarımı pratikte nasıl etkiler?'],
];
const STAGE = { karar: 'karar verildi, henüz yapılmadı', yazildi: 'yazıldı, henüz yayında değil', kullanimda: 'kullanımda' };

export const undoOf = (d: Decision) => UNDO[d.undo] ?? { label: d.undo, color: 'text', text: d.undo };
export const titleOf = (d: Decision) => d.outcome ?? d.title;

/** How far a decision got, or what took its place. */
export const stageOf = (d: Decision) =>
  d.replacedBy ? `yerine ${d.replacedBy} numara geldi` : d.stage ? STAGE[d.stage] : 'ne durumda olduğu yazılmamış';

export const waitingFor = (d: Decision) =>
  d.status === 'review'
    ? 'seni bekliyor'
    : d.status === 'waiting'
      ? 'Claude cevaplayacak'
      : '';

/** A name in lines short enough for a card; each line is centered by itself. */
export function linesOf(name: string, most: number): string[] {
  const lines: string[] = [];
  for (const word of name.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= most) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
