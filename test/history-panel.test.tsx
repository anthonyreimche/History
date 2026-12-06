// The History panel in a DOM, over a real zustand develop store: every step of

// the open photo's history, oldest first, the one shown marked, the ones after

// it dimmed, a click going to a step, and the list following history changes

// made anywhere else (undo, redo, a new commit).



import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_CLASS, HISTORY_CSS, HistoryPanel, LIST_CLASS, PREVIEW_DELAY_MS, TABS_CLASS } from "../src/HistoryPanel";

import { React, initRuntime } from "../src/rt";

import type { EditSnapshot } from "../src/safelight";

import { PREVIEW_ON_HOVER_KEY, SHOW_CHANGES_KEY } from "../src/settings";

import { fakeApi, snapshot, type Rig } from "./support/fake-api";

import { descriptor } from "./support/fixtures";



const HISTORY: EditSnapshot[] = [

  snapshot("Original", { exposure: 0, contrast: 0 }),

  snapshot("Exposure", { exposure: 0.5, contrast: 0 }),

  snapshot("Contrast", { exposure: 0.5, contrast: 20 }),

  snapshot("Preset", { exposure: 1, contrast: 10, tint: 4 }),

];



let scrolled: Element[];



beforeEach(() => {

  scrolled = [];

  Element.prototype.scrollIntoView = vi.fn(function (this: Element) {

    scrolled.push(this);

  });

});



afterEach(cleanup);



function mount(options: Parameters<typeof fakeApi>[0] = {}): Rig {

  const rig = fakeApi(options);

  initRuntime(rig.api);

  render(<HistoryPanel />);

  return rig;

}



const rows = () => [...document.querySelectorAll<HTMLButtonElement>("[data-row] > button")];

const labelOf = (row: HTMLButtonElement) => row.querySelector("[data-part=label]")?.textContent;

const labels = () => rows().map(labelOf);

const current = () =>

  rows().filter((r) => r.parentElement?.hasAttribute("data-current") && r.getAttribute("aria-current") === "step");

const dimmed = () => rows().filter((r) => r.parentElement?.hasAttribute("data-dimmed")).map(labelOf);

const detailOf = (row: HTMLButtonElement) => row.querySelector("[data-part=detail]")?.textContent;

const details = () => document.querySelectorAll("[data-part=detail]");



describe("HistoryPanel", () => {

  it("lists every step, oldest first, by the label it was committed under", () => {

    mount({ history: HISTORY });

    expect(labels()).toEqual(["Original", "Exposure", "Contrast", "Preset"]);

    expect(screen.getByRole("list", { name: "Edit history" })).toBeTruthy();

  });



  it("marks the step shown and dims the steps after it, which redo would bring back", () => {

    mount({ history: HISTORY, at: 1 });

    expect(current().map(labelOf)).toEqual(["Exposure"]);

    expect(dimmed()).toEqual(["Contrast", "Preset"]);

  });



  it("goes to a step when it is clicked, back or forward", () => {

    const rig = mount({ history: HISTORY });

    fireEvent.click(rows()[1]);

    expect(rig.moves).toEqual([1]);

    expect(current()).toEqual([rows()[1]]);

    fireEvent.click(rows()[3]);

    expect(rig.moves).toEqual([1, 3]);

    expect(dimmed()).toEqual([]);

  });



  it("follows undo, redo and new steps made anywhere else", () => {

    const rig = mount({ history: HISTORY });

    act(() => rig.develop.setState({ historyIndex: 2 }));

    expect(current().map(labelOf)).toEqual(["Contrast"]);

    act(() =>

      rig.develop.setState({

        history: [...HISTORY.slice(0, 3), snapshot("Tint", { exposure: 0.5, contrast: 20, tint: 9 })],

        historyIndex: 3,

      }),

    );

    expect(labels()).toEqual(["Original", "Exposure", "Contrast", "Tint"]);

    expect(dimmed()).toEqual([]);

  });



  it("keeps the step shown in view by scrolling its own list, never the column around it", () => {

    const layout = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (

      this: HTMLElement,

    ) {

      const list = this.closest<HTMLElement>(`.${LIST_CLASS}`);

      if (!list) return new DOMRect();

      if (this === list) return new DOMRect(0, 0, 200, 50);

      return new DOMRect(0, rows().indexOf(this as HTMLButtonElement) * 25 - list.scrollTop, 200, 25);

    });

    const rig = mount({ history: HISTORY });

    const list = document.querySelector<HTMLElement>(`.${LIST_CLASS}`)!;

    expect(list.scrollTop).toBe(50);

    act(() => rig.develop.setState({ historyIndex: 0 }));

    expect(list.scrollTop).toBe(0);

    act(() => rig.develop.setState({ historyIndex: 1 }));

    expect(list.scrollTop).toBe(0);

    expect(scrolled).toEqual([]);

    layout.mockRestore();

  });



  it("shows what each step changed beside it, and in full on hover", () => {

    mount({ history: HISTORY });

    expect(rows().map(detailOf)).toEqual(["", "+0.5", "+20", "3 changes"]);

    expect(rows()[0].title).toBe("The photo as opened");

    expect(rows()[3].title).toBe("Exposure: 0.5 → 1\nContrast: 20 → 10\nTint: — → 4");

  });



  it("reads a panel switch step by its label alone, whatever the switch set with it", () => {

    const history = [

      snapshot("Original", { exposure: 0 }),

      snapshot("Glow on", { exposure: 0 }, { "acme.glow.on": 1, "acme.glow.level": 2 }, {

        panelSwitch: { panelId: "acme.glow", on: true },

      }),

      snapshot("Glow off", { exposure: 0 }, { "acme.glow.on": 0, "acme.glow.level": 2 }, {

        panelSwitch: { panelId: "acme.glow", on: false },

      }),

    ];

    mount({ history });

    expect(rows().map(detailOf)).toEqual(["", undefined, undefined]);

    expect(rows()[1].title).toBe("On: — → 1\nLevel: — → 2");

  });



  it("hides what each step changed when the Preferences toggle is off, keeping it on hover", () => {

    mount({ history: HISTORY, settings: { [SHOW_CHANGES_KEY]: false } });

    expect(details()).toHaveLength(0);

    expect(rows()[3].title).toBe("Exposure: 0.5 → 1\nContrast: 20 → 10\nTint: — → 4");

  });



  it("follows the toggle as it is flipped, without reopening the panel", () => {

    const rig = mount({ history: HISTORY });

    act(() => rig.api.settings.set(SHOW_CHANGES_KEY, false));

    expect(details()).toHaveLength(0);

    act(() => rig.api.settings.set(SHOW_CHANGES_KEY, true));

    expect(detailOf(rows()[3])).toBe("3 changes");

  });



  it("names extension values by their tool and label", () => {

    mount({

      history: [snapshot("Original"), snapshot("Shadows", {}, { "toneeq.shadows": 12 })],

      descriptors: {

        "toneeq.shadows": descriptor({

          qualifiedKey: "toneeq.shadows",

          localKey: "shadows",

          stageId: "toneeq",

          stageName: "Tone Equalizer",

          extensionName: "Tone Equalizer",

          default: 0,

          label: "Shadows",

        }),

      },

    });

    expect(rows()[1].title).toBe("Tone Equalizer › Shadows: 0 → 12");

  });



  it("shows extension values in their slider's units where core can say them (Safelight 3.2.10)", () => {

    const detail = descriptor({

      qualifiedKey: "local-contrast.lightness.detail",

      localKey: "detail",

      stageId: "local-contrast.lightness",

      stageName: "Local Contrast",

      extensionName: "Local Contrast",

      default: 1,

      label: "Detail",

    });

    const history = [snapshot("Original"), snapshot("Detail", {}, { "local-contrast.lightness.detail": 1.75 })];

    const descriptors = { "local-contrast.lightness.detail": detail };

    const format = (_key: string, value: number, options?: { change?: boolean }) =>

      options?.change ? `+${Math.round(value * 100)}` : String(Math.round(value * 100 + 100));

    mount({ history, descriptors, format });

    expect(detailOf(rows()[1])).toBe("+75");

    expect(rows()[1].title).toBe("Local Contrast › Detail: 200 → 275");

    cleanup();

    mount({ history, descriptors });

    expect(detailOf(rows()[1])).toBe("+0.75");

    expect(rows()[1].title).toBe("Local Contrast › Detail: 1 → 1.75");

  });



  it("lists the changes of the extension that made a step first, leaving out values it works out per photo", () => {

    const glow = descriptor({

      qualifiedKey: "glow.glowAmount",

      localKey: "glowAmount",

      stageId: "glow",

      stageName: "Glow",

      extensionName: "Glow",

      default: 1,

      label: "Glow amount",

    });

    const cropScale = descriptor({

      qualifiedKey: "lens.cropScale",

      localKey: "cropScale",

      stageId: "lens",

      stageName: "Lens Distortion",

      extensionName: "Lens Correction",

      default: 1,

      label: "Crop scale",

      computed: true,

    });

    mount({

      history: [

        snapshot("Original", { exposure: 0 }),

        snapshot("Glow amount", { exposure: 0.5 }, { "lens.cropScale": 1.00039, "glow.glowAmount": 30 }, { source: "glow" }),

      ],

      descriptors: { "glow.glowAmount": glow, "lens.cropScale": cropScale },

    });

    expect(rows()[1].title).toBe("Glow amount: 1 → 30\nExposure: 0 → 0.5");

    expect(detailOf(rows()[1])).toBe("2 changes");

  });



  it("says so when no photo is open", () => {

    mount();

    expect(rows()).toEqual([]);

    expect(document.querySelector(`.${EMPTY_CLASS}`)?.textContent).toBe("No photo open");

  });



  it("says it in core's small muted text, which grows with Larger text", () => {

    mount();

    const text = document.querySelector<HTMLElement>(`.${EMPTY_CLASS} [data-text]`);

    expect(text?.dataset).toMatchObject({ tone: "muted", size: "sm" });

  });



  it("says so when the photo's history couldn't be read", () => {

    const rig = mount();

    act(() => rig.develop.setState({ editError: "Couldn't read the file." }));

    expect(document.querySelector(`.${EMPTY_CLASS}`)?.textContent).toBe("This photo's history couldn't be read.");

  });

});



describe("HistoryPanel inset", () => {

  it("sits in core's History panel body, so its edges line up with core panels", () => {

    mount({ history: HISTORY });

    const body = document.querySelector<HTMLElement>("[data-panel]");

    expect(body?.dataset.panel).toBe("History");

    expect(body?.querySelector(`.${TABS_CLASS}`)).toBeTruthy();

    expect(body?.querySelector(`.${LIST_CLASS}`)).toBeTruthy();

  });



  it("puts its empty notices in the same body", () => {

    mount();

    expect(document.querySelector("[data-panel]")?.querySelector(`.${EMPTY_CLASS}`)?.textContent).toBe("No photo open");

  });

});



describe("HISTORY_CSS", () => {

  it("adds no inset of its own past core's panel body", () => {

    expect(HISTORY_CSS).not.toMatch(/padding/);

  });



  it("leaves type and colour to the kit, so Larger text and the theme reach the panel", () => {

    expect(HISTORY_CSS).not.toMatch(/font-size|color|sl-larger-text|var\(/);

  });



  it("caps the list's height and scrolls inside it, however long the history", () => {

    const listRule = HISTORY_CSS.split("\n").find((line) => line.includes(`.${LIST_CLASS})`));

    expect(listRule).toMatch(/max-height: \d/);

    expect(listRule).toContain("overflow-y: auto");

  });

});



describe("HistoryPanel hover preview", () => {

  const WITH_BAGS: EditSnapshot[] = [

    snapshot("Original", { exposure: 0 }),

    snapshot("Exposure", { exposure: 0.5 }, { "a.stage.k": 1 }),

    snapshot("Contrast", { exposure: 0.5, contrast: 20 }, { "a.stage.k": 1, "b.stage.k": 2 }),

  ];

  const settle = (ms = PREVIEW_DELAY_MS) => act(() => void vi.advanceTimersByTime(ms));



  beforeEach(() => vi.useFakeTimers());

  afterEach(() => vi.useRealTimers());



  it("shows the step as it was, params and bag alike, once the pointer rests on it", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    expect(rig.previews).toEqual([]);

    settle();

    expect(rig.previews).toEqual([{ params: WITH_BAGS[1].params, paramBag: WITH_BAGS[1].paramBag, options: { exact: true } }]);

  });



  it("previews nothing for a pointer that only passes over a row", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    settle(PREVIEW_DELAY_MS - 1);

    fireEvent.mouseLeave(rows()[1].parentElement!);

    settle(1000);

    expect(rig.previews).toEqual([]);

  });



  it("puts the live edit back when the pointer leaves the list", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    settle();

    fireEvent.mouseLeave(rows()[1].parentElement!);

    settle(1000);

    expect(rig.order).toEqual(["preview", "clear"]);

  });



  it("moves from row to row without the live edit showing in between", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    settle();

    fireEvent.mouseLeave(rows()[1].parentElement!);

    fireEvent.mouseEnter(rows()[2].parentElement!);

    settle(1000);

    expect(rig.order).toEqual(["preview", "preview"]);

    expect(rig.previews.at(-1)).toMatchObject({ params: WITH_BAGS[2].params });

  });



  it("clears the preview before it goes to the clicked step", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    settle();

    fireEvent.click(rows()[1]);

    expect(rig.order).toEqual(["preview", "clear", "go:1"]);

    settle(1000);

    expect(rig.order).toEqual(["preview", "clear", "go:1"]);

  });



  it("drops a preview still waiting when the step is clicked", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    fireEvent.click(rows()[1]);

    settle(1000);

    expect(rig.order).toEqual(["go:1"]);

  });



  it("clears the preview when the panel closes", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    settle();

    cleanup();

    expect(rig.order).toEqual(["preview", "clear"]);

  });



  it("clears the preview when the history changes under the pointer", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    settle();

    act(() => rig.develop.setState({ history: [...WITH_BAGS, snapshot("Tint", { tint: 4 })], historyIndex: 3 }));

    expect(rig.order).toEqual(["preview", "clear"]);

  });



  it("previews nothing on the Local tab", () => {

    const rig = mount({

      history: [snapshot("Original"), snapshot("Exposure", { exposure: 1 }, {}, { source: "a" })],

      settings: { tab: "local" },

    });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    settle(1000);

    expect(rig.order).toEqual([]);

  });



  it("clears at once on the tab change", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    settle();

    act(() => rig.api.settings.set("tab", "local"));

    expect(rig.order).toEqual(["preview", "clear"]);

  });



  it("ignores a pointer coming on with a button held, as in a drag", () => {

    const rig = mount({ history: WITH_BAGS });

    fireEvent.mouseEnter(rows()[1].parentElement!, { buttons: 1 });

    settle(1000);

    expect(rig.order).toEqual([]);

  });



  it("previews nothing when the Preferences toggle is off", () => {

    const rig = mount({ history: WITH_BAGS, settings: { [PREVIEW_ON_HOVER_KEY]: false } });

    fireEvent.mouseEnter(rows()[1].parentElement!);

    settle(1000);

    expect(rig.order).toEqual([]);

  });



  it("previews a step once its row takes keyboard focus, as it does for the pointer", () => {
    const rig = mount({ history: WITH_BAGS });
    fireEvent.focus(rows()[1]);
    expect(rig.previews).toEqual([]);
    settle();
    expect(rig.previews).toEqual([{ params: WITH_BAGS[1].params, paramBag: WITH_BAGS[1].paramBag, options: { exact: true } }]);
  });

  it("previews nothing for focus that moves on before the delay", () => {
    const rig = mount({ history: WITH_BAGS });
    fireEvent.focus(rows()[1]);
    settle(PREVIEW_DELAY_MS - 1);
    fireEvent.blur(rows()[1]);
    settle(1000);
    expect(rig.order).toEqual([]);
  });

  it("puts the live edit back when focus leaves the list", () => {
    const rig = mount({ history: WITH_BAGS });
    fireEvent.focus(rows()[1]);
    settle();
    fireEvent.blur(rows()[1]);
    settle(1000);
    expect(rig.order).toEqual(["preview", "clear"]);
  });

  it("moves focus from row to row without the live edit showing in between", () => {
    const rig = mount({ history: WITH_BAGS });
    fireEvent.focus(rows()[1]);
    settle();
    fireEvent.blur(rows()[1]);
    fireEvent.focus(rows()[2]);
    settle(1000);
    expect(rig.order).toEqual(["preview", "preview"]);
    expect(rig.previews.at(-1)).toMatchObject({ params: WITH_BAGS[2].params });
  });

  it("clears a focus preview before Enter or a click goes to the step", () => {
    const rig = mount({ history: WITH_BAGS });
    fireEvent.focus(rows()[1]);
    settle();
    fireEvent.click(rows()[1]);
    settle(1000);
    expect(rig.order).toEqual(["preview", "clear", "go:1"]);
  });

  it("previews nothing on focus when the Preferences toggle is off", () => {
    const rig = mount({ history: WITH_BAGS, settings: { [PREVIEW_ON_HOVER_KEY]: false } });
    fireEvent.focus(rows()[1]);
    settle(1000);
    expect(rig.order).toEqual([]);
  });

  it("keeps the hover change list on every row", () => {

    mount({ history: HISTORY });

    expect(rows()[3].title).toBe("Exposure: 0.5 → 1\nContrast: 20 → 10\nTint: — → 4");

  });

  describe("keyboard navigation", () => {
    it("moves focus down and up between rows, stopping at the ends", () => {
      mount({ history: HISTORY });
      rows()[1].focus();
      fireEvent.keyDown(rows()[1], { key: "ArrowDown" });
      expect(document.activeElement).toBe(rows()[2]);
      fireEvent.keyDown(rows()[2], { key: "ArrowUp" });
      fireEvent.keyDown(rows()[1], { key: "ArrowUp" });
      expect(document.activeElement).toBe(rows()[0]);
      fireEvent.keyDown(rows()[0], { key: "ArrowUp" });
      expect(document.activeElement).toBe(rows()[0]);
    });

    it("jumps to the first and last rows on Home and End", () => {
      mount({ history: HISTORY });
      rows()[1].focus();
      fireEvent.keyDown(rows()[1], { key: "End" });
      expect(document.activeElement).toBe(rows()[3]);
      fireEvent.keyDown(rows()[3], { key: "Home" });
      expect(document.activeElement).toBe(rows()[0]);
    });

    it("keeps the arrow keys from reaching the app's shortcuts", () => {
      mount({ history: HISTORY });
      const reached = vi.fn();
      document.addEventListener("keydown", reached);
      rows()[1].focus();
      const down = fireEvent.keyDown(rows()[1], { key: "ArrowDown" });
      document.removeEventListener("keydown", reached);
      expect(down).toBe(false);
      expect(reached).not.toHaveBeenCalled();
      expect(document.querySelector(`.${LIST_CLASS}`)?.getAttribute("data-own-keys")).toBe("ArrowUp ArrowDown Home End");
    });

    it("leaves other keys, and arrows with a modifier, to the app", () => {
      mount({ history: HISTORY });
      rows()[1].focus();
      expect(fireEvent.keyDown(rows()[1], { key: "ArrowRight" })).toBe(true);
      expect(fireEvent.keyDown(rows()[1], { key: "ArrowDown", ctrlKey: true })).toBe(true);
      expect(document.activeElement).toBe(rows()[1]);
    });

    it("previews the row focus lands on", () => {
      const rig = mount({ history: WITH_BAGS });
      rows()[1].focus();
      fireEvent.keyDown(rows()[1], { key: "ArrowDown" });
      settle();
      expect(rig.previews.at(-1)?.params).toEqual(WITH_BAGS[2].params);
    });
  });
});
