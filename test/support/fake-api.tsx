// A stand-in Safelight API over real React and zustand, with only what this
// extension uses: reading any other member throws, naming it. The develop
// store holds an edit history the way core's does, goToHistory moves through it
// as core's does (and is recorded), and so is every registration. Settings
// persist in a map and tell onChange listeners, as core's do. Local history is
// read from each step's `source` and `local` as core reads it; a local move is
// recorded, not made. The kit's controls are plain HTML stand-ins that show the
// props they were given: a list row's `current` and `dimmed` as data
// attributes, its label and detail as marked parts of its button; core's Panel
// as a div carrying its title.

import * as React from "react";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import type {
  DevelopState,
  EditSnapshot,
  LocalHistoryView,
  LocalStep,
  PanelContribution,
  ParamDescriptor,
  SafelightAPI,
  SettingsContribution,
  StylesheetContribution,
} from "../../src/safelight";

export { snapshot } from "./fixtures";

type FakeDevelop = Pick<
  DevelopState,
  "history" | "historyIndex" | "editError" | "goToHistory" | "goToLocalHistory" | "setPreviewParams"
>;

/** One setPreviewParams call: the params and bag it was given, null when it cleared. */
export type PreviewCall = { params: unknown; paramBag: unknown; options: unknown } | null;

type FakeMembers = Pick<
  SafelightAPI,
  "version" | "extensionId" | "react" | "registerPanel" | "registerStylesheet" | "registerSettings" | "settings" | "i18n"
> & {
  ui: Pick<SafelightAPI["ui"], "SegmentedControl" | "Select" | "List" | "ListRow" | "Text">;
  components: Pick<SafelightAPI["components"], "Panel">;
  params: Pick<SafelightAPI["params"], "get"> & Partial<Pick<SafelightAPI["params"], "format">>;
  stores: Pick<SafelightAPI["stores"], "useDevelopStore">;
  develop: Pick<
    SafelightAPI["develop"],
    "useLocalHistory" | "useHistorySources" | "useChosenHistorySource" | "chooseHistorySource"
  >;
};

export interface Rig {
  api: SafelightAPI;
  develop: UseBoundStore<StoreApi<FakeDevelop>>;
  /** Every index goToHistory was called with, in order. */
  moves: number[];
  /** Every goToLocalHistory call, in order. */
  localMoves: [source: string, position: number][];
  /** Every setPreviewParams call, in order, null for a clear. */
  previews: PreviewCall[];
  /** Every preview, clear and go-to call in one sequence: "preview", "clear", "go:N". */
  order: string[];
  /** What chooseHistorySource picked, null when following the latest. */
  pin: UseBoundStore<StoreApi<{ pin: string | null }>>;
  panels: PanelContribution[];
  stylesheets: StylesheetContribution[];
  settingsSections: SettingsContribution[];
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** A locale file's message: text, or plural forms picked by `count`. */
export type Message = string | Readonly<{ other: string } & Partial<Record<string, string>>>;

/** Fills `{name}` placeholders and picks a plural form the way core does. */
function fill(message: Message, values: Readonly<Record<string, string | number>> | undefined, language: string): string {
  const count = values?.count;
  const text =
    typeof message === "string"
      ? message
      : typeof count === "number"
        ? (message[`=${count}`] ?? message[new Intl.PluralRules(language).select(count)] ?? message.other)
        : message.other;
  return text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));
}

/** Core's reading of one extension's steps (local-history.ts). */
function readLocal(history: readonly EditSnapshot[], at: number, source: string): Omit<LocalHistoryView, "name"> {
  let steps: LocalStep[] = [];
  let cursor = -1;
  for (let index = 1; index <= at && index < history.length; index++) {
    const step = history[index];
    if (step.source !== source) continue;
    if (step.local) {
      cursor = step.local.to === null ? -1 : steps.findIndex((s) => s.index === step.local?.to);
    } else {
      steps = [...steps.slice(0, cursor + 1), { index, label: step.label, timestamp: step.timestamp }];
      cursor = steps.length - 1;
    }
  }
  return { source, steps, cursor };
}

function sourcesOf(history: readonly EditSnapshot[], at: number): string[] {
  const seen = new Set<string>();
  for (let index = Math.min(at, history.length - 1); index > 0; index--) {
    const source = history[index].source;
    if (source) seen.add(source);
  }
  return [...seen];
}

/** A develop store holding `history`, showing step `at` (the newest unless
 *  told). With no history, no photo is open: index -1, as core starts. */
export function fakeApi({
  history = [],
  at = history.length - 1,
  descriptors = {},
  settings = {},
  names = {},
  format,
  language = "en",
  messages = {},
}: {
  history?: EditSnapshot[];
  at?: number;
  descriptors?: Record<string, ParamDescriptor>;
  settings?: Record<string, unknown>;
  /** Extension names by id; an id without one is shown as itself. */
  names?: Record<string, string>;
  /** api.params.format, which cores before Safelight 3.2.10 don't have. */
  format?: SafelightAPI["params"]["format"];
  /** The interface's language, and the extension's messages in it. */
  language?: string;
  messages?: Record<string, Message>;
} = {}): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values, language);
  };
  const moves: number[] = [];
  const localMoves: [string, number][] = [];
  const previews: PreviewCall[] = [];
  const order: string[] = [];
  const pin = create<{ pin: string | null }>()(() => ({ pin: null }));
  const nameOf = (id: string) => names[id] ?? id;
  const panels: PanelContribution[] = [];
  const stylesheets: StylesheetContribution[] = [];
  const settingsSections: SettingsContribution[] = [];
  const stored = new Map(Object.entries(settings));
  const listeners = new Set<(key: string, value: unknown) => void>();
  const develop = create<FakeDevelop>()((set) => ({
    history,
    historyIndex: at,
    editError: null,
    goToHistory: (index) => {
      moves.push(index);
      order.push(`go:${index}`);
      set((s) => (Number.isInteger(index) && index >= 0 && index < s.history.length ? { historyIndex: index } : {}));
    },
    goToLocalHistory: async (source, position) => void localMoves.push([source, position]),
    setPreviewParams: (params, paramBag, options) => {
      previews.push(params ? { params, paramBag, options } : null);
      order.push(params ? "preview" : "clear");
    },
  }));
  const members: FakeMembers = {
    version: 1,
    extensionId: "history",
    react: React,
    registerPanel: (c) => void panels.push(c),
    registerStylesheet: (c) => void stylesheets.push(c),
    registerSettings: (c) => void settingsSections.push(c),
    settings: {
      get: <T,>(key: string, fallback: T) => (stored.has(key) ? (stored.get(key) as T) : fallback),
      set: (key, value) => {
        stored.set(key, value);
        listeners.forEach((listener) => listener(key, value));
      },
      onChange: (listener) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
    },
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    ui: {
      SegmentedControl: ({ value, onChange, options }) => (
        <div role="group">
          {options.map((o) => (
            <button key={o.value} type="button" title={o.title} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
              {o.label}
            </button>
          ))}
        </div>
      ),
      Select: ({ value, onChange, options = [], ariaLabel, title }) => (
        <select aria-label={ariaLabel} title={title} value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ),
      List: ({ ariaLabel, children }) => <ol aria-label={ariaLabel}>{children}</ol>,
      ListRow: ({ label, detail, current, dimmed, onMouseEnter, onMouseLeave, ...button }) => (
        <li
          data-row=""
          data-current={current ? "" : undefined}
          data-dimmed={dimmed ? "" : undefined}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
        >
          <button type="button" {...button}>
            <span data-part="label">{label}</span>
            {detail != null && <span data-part="detail">{detail}</span>}
          </button>
        </li>
      ),
      Text: ({ tone, size, children }) => (
        <span data-text="" data-tone={tone} data-size={size}>
          {children}
        </span>
      ),
    },
    components: {
      Panel: ({ title, children }) => <div data-panel={title}>{children}</div>,
    },
    params: { get: (key) => descriptors[key], ...(format && { format }) },
    stores: { useDevelopStore: develop as unknown as SafelightAPI["stores"]["useDevelopStore"] },
    develop: {
      useLocalHistory: (source) => {
        const history = develop((s) => s.history);
        const at = develop((s) => s.historyIndex);
        return React.useMemo(
          () => (source ? { ...readLocal(history, at, source), name: nameOf(source) } : null),
          [history, at, source],
        );
      },
      useHistorySources: () => {
        const history = develop((s) => s.history);
        const at = develop((s) => s.historyIndex);
        return React.useMemo(() => sourcesOf(history, at).map((id) => ({ id, name: nameOf(id) })), [history, at]);
      },
      useChosenHistorySource: () => {
        const history = develop((s) => s.history);
        const at = develop((s) => s.historyIndex);
        const picked = pin((s) => s.pin);
        return picked ?? sourcesOf(history, at)[0] ?? null;
      },
      chooseHistorySource: (source) => pin.setState({ pin: source }),
    },
  };
  return {
    api: strict(members, "api") as unknown as SafelightAPI,
    develop,
    moves,
    localMoves,
    previews,
    order,
    pin,
    panels,
    stylesheets,
    settingsSections,
    asked,
  };
}

function strict<T extends object>(target: T, path: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.tsx.`);
      const value: unknown = Reflect.get(obj, key, receiver);
      const isPlainObject = typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
      return isPlainObject && key !== "react" ? strict(value, `${path}.${key}`) : value;
    },
  });
}
