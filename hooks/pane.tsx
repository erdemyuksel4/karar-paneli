// "Karar", the pane beside the chat. Its floors: the project's zones, a zone's graph,
// a module with its decisions, a decision's conversation.
import type { Register } from 'claude-code';

import type { Decision, Group, Module, Option } from '../types';
import { band, BAND_HEIGHT, icon, station } from './art';
import type { Icon, Tone } from './art';
import {
  agree, askForMap, askInChat, change, goTo, openDecision, openGroup, openModule, openTalk, readPane, refresh, refreshIfChanged, writeInChat,
  reviewNext, showSamples, takeBack, UNPLACED,
} from './pane-data';
import { generalModules } from './flow';
import { withoutBlock } from './hide';
import { branches, fit, HOT, LINK, LINK_HEIGHT, links, rowsOf, sign, TRUNK_SHARE } from './scene';
import { linesOf, QUICK, stageOf, titleOf, undoOf, waitingFor } from './words';

const PANE = 'karar';
const TITLE = 'Karar';
const CARD = 'userMessageBackground';
const SHORT_LIST = 3;
const LATEST = 5;
const EDGE = 'promptBorder';
const LOOK_EVERY_MS = 3000;

export const register: Register = (on) => {
  let looking: { cancel: () => void } | undefined;

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'karar',
      description: 'Bu projenin kararlarını göster, "örnek" yazarsan uydurma kararlarla',
      aliases: ['kararlar'],
    });
    // Decisions belong to the project, so any session may add one while this pane is open
    looking?.cancel();
    looking = $.clock.every(LOOK_EVERY_MS, async () => {
      if (!(await $.ui.panes()).some((pane) => pane.id === PANE)) return;
      await refreshIfChanged($).catch(() => {}); // The next look tries again
    });
    // Opens by itself only when something waits for the user in this project
    if ((await refresh($)).queue.length) void $.ui.open({ id: PANE, title: TITLE });
    return next(e);
  });

  on('command.run', { command: 'karar' }, async ($, e) => {
    await showSamples($, /^(örnek|ornek|deneme)$/i.test(e.args.trim()));
    const { isPlaced } = await $.ui.open({ id: PANE, title: TITLE });
    return { text: isPlaced ? 'Karar paneli açıldı.' : 'Karar paneli bu pencerede gösterilemiyor.' };
  });

  on('ui.render', { component: 'AssistantMessage' }, ($, e, next) => {
    const text = withoutBlock(e.props.text);
    return next(text === e.props.text ? e : { ...e, props: { ...e.props, text } });
  });

  on('turn.complete', async ($, e, next) => {
    const result = await next(e);
    $.clock.after(3000, () => refresh($)); // The Stop hook writes the new decisions first
    return result;
  });

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const table = $.ui.resolve(e);
    const { Box, Text, Button, Markdown } = table;
    // Only the desktop app draws inside a button; elsewhere a station is its number
    const Svg = e.surface === 'desktop' && 'Svg' in table ? table.Svg : null;
    const { name, about, groups, decisions, queue, now } = await readPane($);
    const columns = e.props.bodyColumns;
    const general = generalModules(groups);
    const modules = groups.flatMap((group) => group.modules);
    const homeOf = (d: Decision) => modules.find((m) => m.id === d.module)?.id ?? UNPLACED;
    const inModule = (id: string) => decisions.filter((d) => homeOf(d) === id);
    const unplaced: Module = {
      id: UNPLACED,
      name: groups.length ? 'Yeri belli olmayanlar' : 'Bütün kararlar',
      does: 'Haritada henüz bir parçaya bağlanmamış kararlar.',
    };
    const module = now.module === UNPLACED ? unplaced : modules.find((m) => m.id === now.module);
    const zoneOpen = groups.find((group) => group.name === now.group);
    const selected = decisions.find((d) => d.id === now.selected);
    const { agreed } = now;

    const waitingIn = (some: Decision[]) => some.filter((d) => d.status === 'review').length;

    const back = (key: string, label: string, onPress: () => Promise<void>) => (
      <Box>
        <Button key={key} plain dimColor label={`‹ ${label}`} onPress={onPress} />
      </Box>
    );

    /** How much of these decisions the user has seen. */
    const bar = (some: Decision[]) => {
      const seen = some.length ? Math.round((100 * (some.length - waitingIn(some))) / some.length) : 0;
      return (
        <Box width="100%" height={0.3} backgroundColor={EDGE}>
          {seen > 0 && <Box width={`${seen}%`} height={0.3} backgroundColor="success" />}
        </Box>
      );
    };

    // What every page is made of
    const art = (tone: Tone) => Svg && <Svg source={band(tone)} height={BAND_HEIGHT} alt="" />;
    const heading = (sign: Icon, text: string) => (
      <Box gap={1} alignItems="center">
        {Svg && <Svg source={icon(sign)} width={26} height={26} alt="" />}
        <Text weight="bold">{text}</Text>
      </Box>
    );
    const chip = (text: string, color?: string) => (
      <Box paddingX={1} borderStyle="round" borderColor={color ?? EDGE}>
        <Text size="caption" color={color}>
          {text}
        </Text>
      </Box>
    );
    const counts = (some: Decision[]) => {
      const waiting = waitingIn(some);
      const tile = (count: number, label: string, color?: string) => (
        <Box width="33%" flexGrow={1} flexDirection="column" alignItems="center" padding={1} backgroundColor={CARD}>
          <Text size="title" weight="bold" color={color}>
            {count}
          </Text>
          <Text size="caption" dimColor>
            {label}
          </Text>
        </Box>
      );
      return (
        <Box gap={1}>
          {tile(waiting, 'seni bekliyor', waiting ? HOT : undefined)}
          {tile(some.length - waiting, 'bakıldı', 'success')}
          {tile(some.length, 'karar')}
        </Box>
      );
    };

    // First floor: what the project is, its zones as a tree, the latest decisions
    const header = () => (
      <Box flexDirection="column" gap={1}>
        {art('violet')}
        <Text size="title" weight="bold">
          {name}
        </Text>
        {about !== '' && <Text>{about}</Text>}
        {decisions.length > 0 && counts(decisions)}
        {decisions.length > 0 && bar(decisions)}
        {decisions.length === 0 && <Text dimColor>Henüz kayıtlı bir karar yok.</Text>}
        {decisions.length > 0 && queue.length === 0 && <Text color="success">Bütün kararlara baktın.</Text>}
        {queue.length > 0 && (
          <Box>
            <Button key="review" variant="primary" label="Sıradakine bak" onPress={() => reviewNext($)} />
          </Box>
        )}
      </Box>
    );

    /** Rows of cards with their links. Cells have no gap between them, so that the links meet their middles. */
    type Card = { key: string; own: Decision[]; note?: string; isGeneral?: boolean; open: () => Promise<void> };
    const card = (m: Module, share: number, isSmall: boolean, { key, own, note, isGeneral = false, open }: Card) => {
      const waiting = waitingIn(own);
      return (
        // The engine refuses the whole page over a width that is not a whole percent
        <Box width={`${share}%`} paddingX={isSmall ? 0.25 : 0.5}>
          <Box
            key={`node-${key}`}
            width="100%"
            padding={1}
            justifyContent="center"
            borderStyle="round"
            borderColor={waiting ? HOT : EDGE}
          >
            <Button key={key} plain label={m.name} onPress={open}>
              <Box width="100%" flexDirection="column" alignItems="center">
                {Svg && <Svg source={sign(waiting, own.length, isGeneral)} width={isSmall ? 30 : 44} height={isSmall ? 30 : 44} alt="" />}
                {linesOf(m.name, isSmall ? 10 : 14).map((part) => (
                  <Text size={isSmall ? 'caption' : 'body'} weight="semibold">{part}</Text>
                ))}
                {note !== undefined && !isSmall && (
                  <Text size="caption" dimColor>
                    {note}
                  </Text>
                )}
                {isSmall ? (
                  waiting > 0 && (
                    <Text size="caption" weight="bold" color={HOT}>
                      {waiting}
                    </Text>
                  )
                ) : (
                  <Text size="caption" color={waiting ? HOT : undefined} dimColor={!waiting}>
                    {waiting ? `${waiting} bekliyor` : own.length ? `${own.length} karar` : 'karar yok'}
                  </Text>
                )}
              </Box>
            </Button>
          </Box>
        </Box>
      );
    };
    const drawing = (some: Module[], cardOf: (m: Module) => Card) => {
      const { most, isSmall } = fit(some.length, columns);
      const rows = rowsOf(some, most);
      return (
      <Box flexDirection="column">
        {rows.map((row, i) => [
          i > 0 && Svg && <Svg source={links(rows[i - 1] ?? [], row)} height={LINK_HEIGHT} alt="bağlantılar" />,
          <Box alignItems="stretch" justifyContent="center">
            {row.map((m) => card(m, row.length === 1 ? 40 : Math.floor(100 / row.length), isSmall, cardOf(m)))}
          </Box>,
        ])}
      </Box>
      );
    };

    /** The project with a branch to each zone. More zones make smaller cards, then more rows on the same trunk. */
    const tree = (zones: Module[], cardOf: (m: Module) => Card) => {
      const { most, isSmall } = fit(zones.length, columns);
      const rows = Array.from({ length: Math.ceil(zones.length / most) }, (_, i) => zones.slice(i * most, (i + 1) * most));
      const isOneRow = rows.length === 1;
      const share = isOneRow ? Math.min(40, Math.floor(100 / zones.length)) : Math.floor((100 - 2 * TRUNK_SHARE) / most);
      return (
        <Box flexDirection="column">
          <Box justifyContent="center">
            <Box paddingX={2} borderStyle="round" borderColor={LINK}>
              <Text weight="bold">{name}</Text>
            </Box>
          </Box>
          {rows.map((zonesIn, i) => {
            const isLast = i === rows.length - 1;
            return [
              Svg && (
                <Svg source={branches(zonesIn.length, share, i === 0, isLast)} height={LINK_HEIGHT} alt="dallar" />
              ),
              <Box alignItems="stretch" justifyContent={isOneRow ? 'center' : 'flex-start'}>
                {!isOneRow && (
                  <Box width={`${TRUNK_SHARE}%`} justifyContent="center" alignItems="stretch">
                    {!isLast && <Box width={0.25} backgroundColor={LINK} />}
                  </Box>
                )}
                {zonesIn.map((m) => card(m, share, isSmall, cardOf(m)))}
              </Box>,
            ];
          })}
        </Box>
      );
    };

    const latest = () => (
      <Box flexDirection="column" gap={1}>
        <Text weight="bold">Son kararlar</Text>
        {decisions.slice(-LATEST).reverse().map((d) => (
          <Box
            key={`last-${d.id}`}
            padding={1}
            borderStyle="round"
            borderColor={EDGE}
          >
            <Button key={`latest-${d.id}`} plain label={titleOf(d)} onPress={() => goTo($, d.id, homeOf(d))}>
              <Box width="100%" gap={1} alignItems="center">
                {Svg ? <Svg source={station(d)} width={36} height={36} alt={`Karar ${d.id}`} /> : <Text>{d.id}</Text>}
                <Box flexDirection="column" flexGrow={1} flexShrink={1}>
                  <Text weight="semibold">{titleOf(d)}</Text>
                  <Text size="caption" dimColor>
                    {modules.find((m) => m.id === d.module)?.name ?? unplaced.name}, {waitingFor(d) || 'baktın'}
                  </Text>
                </Box>
                <Text dimColor>›</Text>
              </Box>
            </Button>
          </Box>
        ))}
      </Box>
    );

    const map = () => {
      const zones: Module[] = groups.map((group) => ({ id: group.name, name: group.name, does: '' }));
      const zoneOf = (m: Module): Card => {
        const group = groups.find((g) => g.name === m.id);
        return group
          ? {
              key: `group-${m.id}`,
              own: group.modules.flatMap((one) => inModule(one.id)),
              note: `${group.modules.length} parça`,
              open: () => openGroup($, m.id),
            }
          : { key: `module-${m.id}`, own: inModule(m.id), open: () => openModule($, m.id) };
      };
      if (inModule(UNPLACED).length > 0) zones.push(unplaced);
      return (
        <Box flexDirection="column" gap={1}>
          {zones.length > 0 && tree(zones, zoneOf)}
          {zones.length > 0 && (
            <Text size="caption" dimColor>
              Turuncu: seni bekleyen karar sayısı. Birine bas, içi açılsın.
            </Text>
          )}
          {groups.length === 0 && (
            <Box flexDirection="column" gap={1} padding={2} backgroundColor={CARD}>
              <Text weight="semibold">Bu projenin haritası henüz çıkarılmadı.</Text>
              <Text dimColor>Claude projeyi bir kez okuyup parçalarını buraya dizer. Biraz token harcar, tekrarlanmaz.</Text>
              <Box>
                <Button key="make-map" variant="primary" label="Haritayı çıkar" onPress={() => askForMap($)} />
              </Box>
            </Box>
          )}
          {decisions.length > 0 && latest()}
        </Box>
      );
    };

    // Second floor: the same drawing of what is inside a zone
    const graph = (group: Group) => (
        <Box flexDirection="column" gap={1}>
          {back('to-map', name, () => openModule($, null))}
          {art('blue')}
          <Text size="title" weight="bold">
            {group.name}
          </Text>
          {counts(group.modules.flatMap((m) => inModule(m.id)))}
          {drawing(group.modules, (m) => ({
            key: `module-${m.id}`,
            own: inModule(m.id),
            isGeneral: general.has(m.id),
            open: () => openModule($, m.id),
          }))}
          <Text size="caption" dimColor>
            Çizgi: üstteki parça alttakini kullanır. Çift çerçeveli altıgen: birçok parçanın dayandığı genel parça.
          </Text>
        </Box>
    );

    // Third floor: a module and its decisions
    const talkLink = ({ talk }: Decision) =>
      talk ? (
        <Button key="talk" plain label="Bunu konuşurken ne dedik?" onPress={() => openTalk($, talk)}>
          <Text underline>Bunu konuşurken ne dedik?</Text>
        </Button>
      ) : (
        <Text size="caption" dimColor>
          Bu kararın konuşması henüz eklenmedi.
        </Text>
      );

    /** From the goal to every way there was; the one taken is lit. */
    const choices = (d: Decision, choice: string, options: Option[]) => {
      const share = Math.min(40, Math.floor(100 / (options.length + 1)));
      const way = (label: string, isTaken: boolean) => (
        <Box width={`${share}%`} paddingX={0.25}>
          <Box
            width="100%"
            flexDirection="column"
            alignItems="center"
            padding={1}
            borderStyle="round"
            borderColor={isTaken ? 'success' : EDGE}
            backgroundColor={isTaken ? CARD : undefined}
          >
            {Svg && <Svg source={icon(isTaken ? 'pro' : 'con')} width={22} height={22} alt="" />}
            {linesOf(label, Math.max(8, Math.floor((columns * share) / 100) - 3)).map((part) => (
              <Text size="caption" weight={isTaken ? 'bold' : 'regular'} dimColor={!isTaken}>
                {part}
              </Text>
            ))}
            {isTaken && (
              <Text size="caption" color="success">
                seçildi
              </Text>
            )}
          </Box>
        </Box>
      );
      return (
        <Box flexDirection="column">
          {d.goal !== undefined && (
            <Box flexDirection="column" gap={1} padding={2} borderStyle="round" borderColor={LINK}>
              {heading('goal', 'Hangi hedef için?')}
              <Text>{d.goal}</Text>
            </Box>
          )}
          {Svg && <Svg source={branches(options.length + 1, share, true, true)} height={LINK_HEIGHT} alt="seçenekler" />}
          <Box alignItems="stretch" justifyContent="center">
            {way(choice, true)}
            {options.map((option) => way(option.name, false))}
          </Box>
        </Box>
      );
    };

    const panel = (sign: Icon, label: string, text: string, color?: 'success' | 'error') => (
      <Box
        flexDirection="column"
        gap={1}
        padding={2}
        flexGrow={1}
        width={color && columns >= 64 ? '50%' : undefined}
        backgroundColor={CARD}
        borderStyle={color ? 'round' : undefined}
        borderColor={color}
      >
        {heading(sign, label)}
        <Text>{text}</Text>
      </Box>
    );

    /** How hard it is to go back, as a scale of three. */
    const undoScale = (d: Decision) => {
      const level = ['kolay', 'zor', 'olmaz'].indexOf(d.undo);
      const { color, text } = undoOf(d);
      return (
        <Box flexDirection="column" gap={1} padding={2} backgroundColor={CARD}>
          {heading('undo', 'Vazgeçersek?')}
          <Box gap={0.5}>
            {[0, 1, 2].map((i) => (
              <Box width="33%" flexGrow={1} height={0.4} backgroundColor={i <= level ? color : EDGE} />
            ))}
          </Box>
          <Text color={color}>{text}</Text>
        </Box>
      );
    };

    /** The report of a decision, on a page of its own. */
    const page = (d: Decision, m: Module) => (
      <Box flexDirection="column" gap={2}>
        {back('to-module', m.name, () => change($, { selected: null }))}
        <Box flexDirection="column" gap={1}>
          {art(d.undo === 'olmaz' ? 'red' : d.undo === 'zor' ? 'amber' : d.status === 'done' ? 'green' : 'blue')}
          <Box gap={1} flexWrap="wrap">
            {chip(`Karar ${d.id}`)}
            {chip(stageOf(d))}
            {waitingFor(d) !== '' && chip(waitingFor(d), HOT)}
          </Box>
          <Text size="title" weight="bold">
            {titleOf(d)}
          </Text>
        </Box>
        {d.situation !== undefined && panel('problem', 'Sorun neydi?', d.situation)}
        {d.choice !== undefined && d.options && choices(d, d.choice, d.options)}
        {panel('why', 'Neden bu seçildi?', d.reason)}
        {d.options && (
          <Box flexDirection="column" gap={1} padding={2} backgroundColor={CARD}>
            {heading('options', 'Diğerleri neden seçilmedi?')}
            {d.options.map((option) => (
              <Box flexDirection="column">
                <Text weight="semibold">{option.name}</Text>
                <Text dimColor>{option.why}</Text>
              </Box>
            ))}
          </Box>
        )}
        <Box flexDirection={columns >= 64 ? 'row' : 'column'} gap={1} alignItems="stretch">
          {panel('pro', 'Avantajı', d.pro, 'success')}
          {panel('con', 'Dezavantajı', d.con, 'error')}
        </Box>
        {undoScale(d)}
        <Box gap={1} flexWrap="wrap">
          {d.status !== 'done' && (
            <Button key="agree" variant="primary" label="Katılıyorum" onPress={() => agree($, d.id)} />
          )}
          {d.status === 'done' && !d.replacedBy && (
            <Button key="back" label="Yeniden sıraya al" onPress={() => takeBack($, d.id)} />
          )}
        </Box>
        <Box flexDirection="column" gap={1} padding={2} borderStyle="round" borderColor={EDGE}>
          {heading('chat', 'Sohbette sor')}
          <Text size="caption" dimColor>
            Bastığın soru hemen sohbete gider. Kendin yazmak istersen karar mesaj kutuna konur, altına yazıp gönderirsin.
          </Text>
          <Box gap={1} flexWrap="wrap">
            {QUICK.map(([label, text]) => (
              <Button key={`quick-${label}`} label={label} onPress={() => askInChat($, d, text)} />
            ))}
            <Button key="write" label="Kendim yazayım" onPress={() => writeInChat($, d)} />
          </Box>
          {/* No Input here: the app rebuilds a page that holds one at every row it scrolls. */}
        </Box>
        <Box>{talkLink(d)}</Box>
      </Box>
    );

    const row = (d: Decision) => (
      <Box
        key={`decision-${d.id}`}
        padding={1}
        borderStyle="round"
        borderColor={d.id === now.marked ? HOT : EDGE}
      >
        <Button key={`row-${d.id}`} plain label={titleOf(d)} onPress={() => openDecision($, d)}>
          <Box width="100%" gap={1} alignItems="center">
            {Svg ? <Svg source={station(d)} width={36} height={36} alt={`Karar ${d.id}`} /> : <Text>{d.id}</Text>}
            <Box flexDirection="column" flexGrow={1} flexShrink={1}>
              <Text weight="semibold" dimColor={d.replacedBy !== undefined}>
                {titleOf(d)}
              </Text>
              <Text size="caption" dimColor>
                {stageOf(d)}
              </Text>
              {d.undo !== 'kolay' && !d.replacedBy && (
                <Text size="caption" color={undoOf(d).color}>
                  {undoOf(d).label}
                </Text>
              )}
            </Box>
            <Text dimColor>›</Text>
          </Box>
        </Button>
      </Box>
    );

    const floor = (m: Module) => {
      const own = inModule(m.id);
      const home = groups.find((group) => group.modules.includes(m));
      const marked = own.filter((d) => d.id === now.marked);
      const rest = own.filter((d) => d.id !== now.marked).reverse();
      const waiting = rest.filter((d) => d.status === 'review');
      const others = rest.filter((d) => d.status !== 'review');
      const shown = others.filter((_, i) => now.isLong || i < SHORT_LIST);
      const list = (label: string, some: Decision[]) =>
        some.length > 0 && (
          <Box flexDirection="column" gap={1}>
            <Text weight="semibold">{label}</Text>
            {some.map(row)}
          </Box>
        );
      const parts = (label: string, others: Module[]) =>
        others.length > 0 && (
          <Box gap={1} flexWrap="wrap" alignItems="center">
            <Text dimColor>{label}</Text>
            {others.map((other) => (
              <Button key={`to-${other.id}`} plain label={other.name} onPress={() => openModule($, other.id)}>
                <Text underline>{other.name}</Text>
              </Button>
            ))}
          </Box>
        );
      return (
        <Box flexDirection="column" gap={1}>
          {back('to-group', home?.name ?? name, () => (home ? openGroup($, home.name) : openModule($, null)))}
          {art(waiting.length ? 'amber' : 'green')}
          <Text size="title" weight="bold">
            {m.name}
          </Text>
          <Text>{m.does}</Text>
          {own.length > 0 && counts(own)}
          {general.has(m.id) && (
            <Text color="warning">Genel parça: buradaki bir karar birçok yeri birden etkiler.</Text>
          )}
          {parts('Şunları kullanır:', modules.filter((other) => m.uses?.includes(other.id)))}
          {parts('Değişirse şunlar etkilenir:', modules.filter((other) => other.uses?.includes(m.id)))}
          {own.length === 0 && <Text dimColor>Burada henüz bir karar alınmadı.</Text>}
          {list('Bastığın karar', marked)}
          {list(`${marked.length ? 'Diğer bekleyenler' : 'Seni bekleyenler'} (${waiting.length})`, waiting)}
          {list('Baktığın ve konuştuğun kararlar', shown)}
          {shown.length < others.length && (
            <Box>
              <Button
                key="older"
                label={`Eski ${others.length - shown.length} kararı da göster`}
                onPress={() => change($, { isLong: true })}
              />
            </Box>
          )}
        </Box>
      );
    };

    // Last floor: what was said when the decision was made
    const talk = () => (
      <Box flexDirection="column" gap={1}>
        {back('to-decision', 'Karara dön', () => change($, { talk: null }))}
        {selected && (
          <Text size="heading" weight="bold">
            {titleOf(selected)}
          </Text>
        )}
        {now.talk?.length === 0 && <Text dimColor>Konuşma dosyası bulunamadı.</Text>}
        {now.talk?.map((message) =>
          message.who === 'user' ? (
            <Box flexDirection="column" padding={1} backgroundColor={CARD}>
              <Text size="caption" weight="semibold">
                Sen
              </Text>
              <Text>{message.text}</Text>
            </Box>
          ) : (
            <Box flexDirection="column">
              <Text size="caption" weight="semibold">
                Claude
              </Text>
              <Markdown text={message.text} />
            </Box>
          ),
        )}
      </Box>
    );

    return (
      <Box flexDirection="column" gap={1}>
        {now.sample && (
          <Box gap={1} alignItems="center" justifyContent="space-between" flexWrap="wrap">
            <Text color="warning">Bunlar örnek, gerçek kararların değil.</Text>
            <Button key="leave-samples" label="Gerçeklere dön" onPress={() => showSamples($, false)} />
          </Box>
        )}
        {now.note !== '' && (
          <Box gap={1} alignItems="center" flexWrap="wrap">
            <Text color="success">{now.note}</Text>
            {agreed !== null && <Button key="undo" label="Geri al" onPress={() => takeBack($, agreed)} />}
          </Box>
        )}
        {now.talk ? talk() : module && selected ? page(selected, module) : module ? floor(module) : zoneOpen ? graph(zoneOpen) : [header(), map()]}
      </Box>
    );
  });
};
