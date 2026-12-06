// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The History panel, in two tabs. Global: every step of the open photo's edit,
// oldest first, read from core's own history, so undo, redo and this list
// always agree. Local: the steps one extension made, read from core's local
// history; going to one moves only that extension's settings.

import { stepChanges } from "./diff";
import { describeStep, stepDetail } from "./format";
import { React, api } from "./rt";
import type { EditSnapshot, LocalHistoryView } from "./safelight";
import { usePreviewOnHover, useSetting, useShowChanges } from "./settings";

export const TABS_CLASS = "history-panel-tabs";
export const LIST_CLASS = "history-panel-list";
export const EMPTY_CLASS = "history-panel-empty";

/** How long the pointer rests on a step before it is previewed, so sweeping down
 *  the list doesn't render every step it crosses. */
export const PREVIEW_DELAY_MS = 90;
/** How long after leaving a step before the live edit is put back: moving to the
 *  next step cancels it, so the live edit never shows in between. */
const RESTORE_DELAY_MS = 60;

/** The keys the list keeps from the app's shortcuts, whose ↑/↓ would otherwise
 *  step to another photo while focus walks the rows. */
const LIST_KEYS = ["ArrowUp", "ArrowDown", "Home", "End"];

/** ↑/↓ move focus to the next or previous row, Home/End to the first or last,
 *  and the app never sees them. */
function moveFocusInList(event: React.KeyboardEvent<HTMLDivElement>) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !LIST_KEYS.includes(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
  const rows = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("li > button")];
  const at = rows.indexOf(document.activeElement as HTMLButtonElement);
  const last = rows.length - 1;
  const next =
    event.key === "Home" ? 0 : event.key === "End" ? last : Math.min(last, Math.max(0, at + (event.key === "ArrowDown" ? 1 : -1)));
  rows[next]?.focus();
}

/** The stored tab: "global" or "local". */
export const TAB_KEY = "tab";
type Tab = "global" | "local";
type RowState = "current" | "redo" | undefined;

const TABS = [
  { value: "global", label: "Global", title: "The photo's whole history: going to a step undoes or redoes every tool" },
  { value: "local", label: "Local", title: "The steps one extension made: going to a step moves only that extension's settings" },
];

/** The panel's layout as plain CSS (the app's Tailwind build never scans an
 *  extension); core's Panel gives the inset, and the kit's List, ListRow and
 *  Text carry its type and colours. `:where()` keeps every rule at zero
 *  specificity. */
export const HISTORY_CSS = `
:where(.${TABS_CLASS}) { display: flex; flex-direction: column; gap: 0.25rem; margin-block: 0 0.5rem; }
:where(.${LIST_CLASS}) { max-height: 20rem; overflow-y: auto; }
`;

/** The dock panel's title. Core's Panel under the same title draws no header of
 *  its own, only the inset every core panel's content takes. */
export const PANEL_TITLE = "History";

export function HistoryPanel() {
  const { Panel } = api.components;
  return (
    <Panel title={PANEL_TITLE}>
      <HistoryBody />
    </Panel>
  );
}

function HistoryBody() {
  const useDevelopStore = api.stores.useDevelopStore;
  const history = useDevelopStore((s) => s.history);
  const editError = useDevelopStore((s) => s.editError);
  const tab = useSetting<Tab>(TAB_KEY, "global");
  const { SegmentedControl } = api.ui;

  if (editError) return <Empty>This photo's history couldn't be read.</Empty>;
  if (history.length === 0) return <Empty>No photo open</Empty>;

  return (
    <>
      <div className={TABS_CLASS}>
        <SegmentedControl size="sm" value={tab} onChange={(value) => api.settings.set(TAB_KEY, value)} options={TABS} />
        {tab === "local" && <LocalPicker />}
      </div>
      {tab === "local" ? <LocalSteps history={history} /> : <GlobalSteps history={history} />}
    </>
  );
}

function GlobalSteps({ history }: { history: readonly EditSnapshot[] }) {
  const historyIndex = api.stores.useDevelopStore((s) => s.historyIndex);
  const goToHistory = api.stores.useDevelopStore((s) => s.goToHistory);
  const listRef = useKeptInView([history, historyIndex]);
  const preview = useStepPreview(history);
  const { List } = api.ui;
  return (
    <div ref={listRef} className={LIST_CLASS} data-own-keys={LIST_KEYS.join(" ")} onKeyDown={moveFocusInList}>
      <List ariaLabel="Edit history">
        {history.map((step, i) => (
          <StepRow
            key={i}
            history={history}
            index={i}
            label={step.label}
            state={i === historyIndex ? "current" : i > historyIndex ? "redo" : undefined}
            onClick={() => {
              preview.clear();
              goToHistory(i);
            }}
            onMouseEnter={(e) => preview.enter(i, e)}
            onMouseLeave={preview.leave}
            onFocus={() => preview.show(i)}
            onBlur={preview.leave}
          />
        ))}
      </List>
    </div>
  );
}

/** Previewing a step as the pointer rests on it or its row takes keyboard focus:
 *  the photo as that step left it, drawn over the live edit and changing nothing.
 *  Moving from step to step swaps the preview with no gap, and it is gone when the
 *  pointer or focus leaves, a step is clicked, the list changes or the panel
 *  closes. */
function useStepPreview(history: readonly EditSnapshot[]) {
  const enabled = usePreviewOnHover();
  const showing = React.useRef(false);
  const showTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const restoreTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  const clear = React.useCallback(() => {
    clearTimeout(showTimer.current);
    clearTimeout(restoreTimer.current);
    if (!showing.current) return;
    showing.current = false;
    api.stores.useDevelopStore.getState().setPreviewParams(null);
  }, []);

  React.useEffect(() => clear, [history, enabled, clear]);

  const show = (index: number) => {
    if (!enabled) return;
    clearTimeout(restoreTimer.current);
    clearTimeout(showTimer.current);
    showTimer.current = setTimeout(() => {
      const step = history[index];
      showing.current = true;
      api.stores.useDevelopStore.getState().setPreviewParams(step.params, step.paramBag, { exact: true });
    }, PREVIEW_DELAY_MS);
  };

  const enter = (index: number, event: React.MouseEvent) => {
    if (event.buttons === 0) show(index);
  };

  const leave = () => {
    clearTimeout(showTimer.current);
    clearTimeout(restoreTimer.current);
    if (showing.current) restoreTimer.current = setTimeout(clear, RESTORE_DELAY_MS);
  };

  return { show, enter, leave, clear };
}

/** The extension whose steps the Local tab shows: the latest edited, or the one picked. */
function LocalPicker() {
  const { Select } = api.ui;
  const sources = api.develop.useHistorySources();
  const local = api.develop.useLocalHistory(api.develop.useChosenHistorySource());
  if (!local) return null;
  const listed = sources.some((s) => s.id === local.source) ? sources : [{ id: local.source, name: local.name }, ...sources];
  return (
    <Select
      ariaLabel="Extension"
      title="Whose steps to show: the extension edited last, until you pick another"
      value={local.source}
      onChange={(id) => api.develop.chooseHistorySource(id)}
      options={listed.map((s) => ({ value: s.id, label: s.name }))}
    />
  );
}

function LocalSteps({ history }: { history: readonly EditSnapshot[] }) {
  const local = api.develop.useLocalHistory(api.develop.useChosenHistorySource());
  const goToLocalHistory = api.stores.useDevelopStore((s) => s.goToLocalHistory);
  const listRef = useKeptInView([local, local?.cursor]);
  const { List } = api.ui;
  if (!local) return <Empty>No extension has changed this photo yet</Empty>;
  const go = (position: number) => void goToLocalHistory(local.source, position);
  return (
    <div ref={listRef} className={LIST_CLASS} data-own-keys={LIST_KEYS.join(" ")} onKeyDown={moveFocusInList}>
      <List ariaLabel={`${local.name} history`}>
        <StepRow
          history={history}
          index={0}
          label={history[0].label}
          title={`${local.name} before its first step`}
          state={local.cursor === -1 ? "current" : undefined}
          onClick={() => go(-1)}
        />
        {local.steps.map((step, i) => (
          <StepRow
            key={step.index}
            history={history}
            index={step.index}
            label={step.label}
            state={localState(local, i)}
            onClick={() => go(i)}
          />
        ))}
      </List>
    </div>
  );
}

const localState = (local: LocalHistoryView, i: number): RowState =>
  i === local.cursor ? "current" : i > local.cursor ? "redo" : undefined;

/** A ref for the list holding the shown step, whose row is scrolled into view
 *  whenever `deps` change. */
function useKeptInView(deps: React.DependencyList): React.RefObject<HTMLDivElement | null> {
  const listRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector('[aria-current="step"]');
    if (list && row) scrollListTo(list, row);
  }, deps);
  return listRef;
}

/** Scroll `list` alone, by the least, to show `row`: scrollIntoView would also
 *  scroll the dock column around the panel, moving the control just used off
 *  screen whenever its edit adds a step. */
function scrollListTo(list: HTMLElement, row: Element): void {
  const shown = list.getBoundingClientRect();
  const at = row.getBoundingClientRect();
  if (at.top < shown.top) list.scrollTop -= shown.top - at.top;
  else if (at.bottom > shown.bottom) list.scrollTop += at.bottom - shown.bottom;
}

function Empty({ children }: { children: string }) {
  const { Text } = api.ui;
  return (
    <div className={EMPTY_CLASS}>
      <Text tone="muted" size="sm">
        {children}
      </Text>
    </div>
  );
}

/** A step: its label, what it changed beside it, and the changes in full on
 *  hover (or `title` in their place). */
function StepRow({
  history,
  index,
  label,
  title,
  state,
  onClick,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
}: {
  history: readonly EditSnapshot[];
  index: number;
  label: string;
  title?: string;
  state: RowState;
  onClick: () => void;
  onMouseEnter?: React.MouseEventHandler<HTMLLIElement>;
  onMouseLeave?: React.MouseEventHandler<HTMLLIElement>;
  onFocus?: React.FocusEventHandler<HTMLButtonElement>;
  onBlur?: React.FocusEventHandler<HTMLButtonElement>;
}) {
  const { ListRow } = api.ui;
  const showChanges = useShowChanges();
  const describe = (key: string) => api.params.get(key);
  const format = "format" in api.params ? api.params.format : undefined;
  const changes = stepChanges(history, index);
  const source = history[index]?.source;
  return (
    <ListRow
      label={label}
      detail={showChanges && !history[index]?.panelSwitch ? stepDetail(changes, describe, source, format) : undefined}
      current={state === "current"}
      aria-current={state === "current" ? "step" : undefined}
      dimmed={state === "redo"}
      title={title ?? describeStep(index, changes, describe, source, format)}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
    />
  );
}
