/** Another way that was possible, and why it was not taken. */
export type Option = { name: string; why: string };
export type Decision = {
  id: number;
  title: string;
  topic: string;
  reason: string;
  pro: string;
  con: string;
  undo: string;
  status: 'review' | 'waiting' | 'done';
  situation?: string;
  outcome?: string;
  /** What the work was for. Older decisions may lack this and the two below. */
  goal?: string;
  /** The chosen way in a few words. */
  choice?: string;
  options?: Option[];
  /** Its place on the map; without one it is shown as unplaced. */
  module?: string;
  stage?: 'karar' | 'yazildi' | 'kullanimda';
  replacedBy?: number;
  /** The name of the conversation kept for it. */
  talk?: string;
};
export type Module = { id: string; name: string; does: string; uses?: string[] };
export type Group = { name: string; modules: Module[] };
/**
 * `queue` holds the numbers of what waits for the user, the most pressing first. `files` are what all
 * this was read from; any session may write to them.
 */
export type Project = { name: string; about: string; groups: Group[]; decisions: Decision[]; queue: number[]; files: string[] };
export type Message = { who: 'user' | 'claude'; text: string };
/** Which floor of the pane is open: the map, a zone's graph, a module, a decision in it, its conversation. */
export type View = {
  /** The name of the open zone; an open module comes before it. */
  group: string | null;
  module: string | null;
  selected: number | null;
  /** The decision the user came to the module for. */
  marked: number | null;
  talk: Message[] | null;
  /** Whether a module lists all its decisions. */
  isLong: boolean;
  /** The last decision agreed to, for taking it back. */
  agreed: number | null;
  note: string;
  /** Whether the made-up decisions are shown. */
  sample: boolean;
};

declare module 'claude-code' {
  interface PluginState {
    'karar-paneli': { project: Shaped<Project>; view: Shaped<View> };
  }
}
