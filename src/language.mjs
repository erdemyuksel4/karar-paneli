// The decision language: one statement per line, inside a ```kayit fence.

export const RULE = `Karar kaydı (karar-paneli eklentisi). Dosya değiştirdiğin her işin SON mesajı en fazla 3 düz cümle ve bu bloktur; başka rapor yazma, proje kuralları rapor istese de onun yerine geçer. Biçim aynen böyle:
\`\`\`kayit
yapildi "ne değişti"
denendi "nasıl denendi, sonuç ne"
senden yok
karar konu "ne seçildi"
  hedef "bu iş ne için yapıldı, kullanıcı neye ulaşacak"
  durum "hangi sorun vardı, kimi etkiliyor"
  secilen "seçilen yolun 2-4 kelimelik adı"
  secenek "başka yolun kısa adı" "neden o seçilmedi"
  neden "..."
  arti "..."
  eksi "..."
  geri kolay
  sor hayir
  asama yazildi
  modul ses
  konusma 3
\`\`\`
Blok sohbette kullanıcıya gösterilmez, yalnızca karar panelinde görünür. Bu yüzden neyin denendiğini, neyin denenmediğini ve kullanıcıdan ne gerektiğini o cümlelerde de söyle.
Değerleri kullanıcının dilinde, bu işi hiç bilmeyen birine anlatır gibi yaz: tam cümle, günlük kelime, açıklanmamış terim yok.
secenek: gerçekten mümkün olan 1-3 başka yol, her biri ayrı satır; uydurma. senden: kullanıcıdan gereken, yoksa yok. geri: kolay|zor|olmaz. sor: kullanıcıya soruldu mu, evet|hayir. asama: karar (yapılmadı)|yazildi (yayında değil)|kullanimda. konusma: kararın konuşulduğu son kaç kullanıcı mesajı saklansın. Eski bir kararın yerine geçiyorsa numarasıyla: yerine 5. Eski bir karar ilerlediyse ayrı satır: asama 5 kullanimda.
Karar sayılır: para, gizlilik, kullanıcının göreceği davranış, geri dönmesi zor iş, kullanıcının hedefinden sapma. Yoksa "karar yok" yaz. Birden çok karar olabilir.
Kullanıcı bir kararı numarasıyla sorarsa sohbette düz cevap ver; karar değişirse blokta: cevap 5 "kısa özet", altına sonuc "yeni hâli".
Sohbette düz yaz; orada karar çıkarsa sona yalnızca karar satırlı bir kayit bloğu ekle.`;

const FIELDS = { hedef: 'goal', durum: 'situation', secilen: 'choice', neden: 'reason', arti: 'pro', eksi: 'con', geri: 'undo', sor: 'asked' };
const OPTIONAL = { asama: 'stage', modul: 'module', konusma: 'talk', yerine: 'replaces' };
const STAGES = ['karar', 'yazildi', 'kullanimda'];
const CHOICES = { geri: ['kolay', 'zor', 'olmaz'], sor: ['evet', 'hayir'], asama: STAGES };
const NUMBERS = ['konusma', 'yerine'];
const REPORT = { yapildi: 'done', denendi: 'tested', senden: 'todo' };

const plain = (word) =>
  word
    .toLocaleLowerCase('tr')
    .replace(/[ıçğöşü]/g, (c) => ({ ı: 'i', ç: 'c', ğ: 'g', ö: 'o', ş: 's', ü: 'u' })[c]);

const unquote = (text) => /^"(.*)"$/.exec(text)?.[1].trim() ?? text.trim();

/**
 * Reads the kayit fences of a reply. Decisions with a missing field are not returned;
 * `problems` says what to fix, in words Claude can act on.
 */
export function parse(text) {
  const result = { found: false, report: null, noDecision: false, decisions: [], answers: [], stages: [], problems: [] };
  const report = {};
  for (const [, body] of String(text ?? '').matchAll(/^[ \t]*```kay[iı]t[ \t]*\r?\n([\s\S]*?)^[ \t]*```/gm)) {
    result.found = true;
    let current = null;
    for (const raw of body.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const [, word, rest] = /^(\S+)\s*(.*)$/.exec(line);
      const key = plain(word);
      if (key in REPORT) {
        report[REPORT[key]] = unquote(rest);
        current = null;
      } else if (key === 'karar') {
        current = null;
        if (plain(rest) === 'yok') {
          result.noDecision = true;
          continue;
        }
        const [, topic, title] = /^([^"\s]+)\s+(".*")$/.exec(rest) ?? [];
        if (!title) {
          result.problems.push(`"${line}" okunamadı, doğrusu: karar konu "ne seçildi"`);
          continue;
        }
        current = { topic, title: unquote(title) };
        result.decisions.push(current);
      } else if (key === 'cevap') {
        const [, id, answer] = /^#?(\d+)\s+(".*")$/.exec(rest) ?? [];
        current = null;
        if (id) result.answers.push((current = { decision: Number(id), text: unquote(answer) }));
        else result.problems.push(`"${line}" okunamadı, doğrusu: cevap 12 "..."`);
      } else if (key === 'asama' && /^#?\d/.test(rest)) {
        const [, id, stage] = /^#?(\d+)\s+(\S+)$/.exec(plain(rest)) ?? [];
        current = null;
        if (STAGES.includes(stage)) result.stages.push({ decision: Number(id), stage });
        else result.problems.push(`"${line}" okunamadı, doğrusu: asama 5 ${STAGES.join('|')}`);
      } else if (key === 'sonuc' && current?.text) {
        current.outcome = unquote(rest);
      } else if (key === 'secenek' && current?.title) {
        const [, name, why] = /^"([^"]+)"\s+"(.+)"$/.exec(rest) ?? [];
        if (name) (current.options ??= []).push({ name: name.trim(), why: why.trim() });
        else result.problems.push(`"${line}" okunamadı, doğrusu: secenek "kısa ad" "neden seçilmedi"`);
      } else if ((key in FIELDS || key in OPTIONAL) && current?.title) {
        const value = unquote(rest);
        const field = FIELDS[key] ?? OPTIONAL[key];
        if (CHOICES[key] && !CHOICES[key].includes(plain(value))) {
          result.problems.push(`${key} yalnızca ${CHOICES[key].join('|')} olabilir`);
        } else if (NUMBERS.includes(key)) current[field] = Number(value.replace('#', '')) || undefined;
        else current[field] = CHOICES[key] || key === 'modul' ? plain(value) : value;
      } else result.problems.push(`"${line}" tanınmadı`);
    }
  }
  result.decisions = result.decisions.filter((decision) => {
    const missing = Object.keys(FIELDS).filter((key) => !decision[FIELDS[key]]);
    if (!decision.options) missing.push('secenek');
    if (missing.length) result.problems.push(`"${decision.title}" kararında eksik: ${missing.join(', ')}`);
    decision.asked = decision.asked === 'evet';
    return !missing.length;
  });
  if (Object.keys(report).length) result.report = report;
  return result;
}

/** What a reply that ends a piece of work still lacks. */
export function missingFromWork(parsed) {
  if (!parsed.found) return ['kayit bloğu yok'];
  const missing = Object.entries(REPORT)
    .filter(([, name]) => !parsed.report?.[name])
    .map(([key]) => `${key} satırı yok`);
  const hasDecision = parsed.noDecision || parsed.decisions.length || parsed.problems.length;
  if (!hasDecision) missing.push('karar satırı yok ("karar yok" da olur)');
  return missing;
}
