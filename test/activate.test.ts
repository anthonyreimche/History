// What activate() registers: the History panel in Develop's left rail, its
// Preferences toggle, and the stylesheet that lays out what the kit doesn't.

import { describe, expect, it } from "vitest";
import { HISTORY_CSS, HistoryPanel } from "../src/HistoryPanel";
import { PANEL_ID, STYLESHEET_ID, activate } from "../src/index";
import { PREVIEW_ON_HOVER_KEY, SHOW_CHANGES_KEY } from "../src/settings";
import { fakeApi } from "./support/fake-api";

describe("activate", () => {
  it("registers the History panel in Develop", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.panels).toEqual([
      {
        id: "history.panel",
        title: "History",
        component: HistoryPanel,
        defaultDock: { module: "develop", direction: "left", order: 3, width: 240, height: 220 },
        modules: ["develop"],
      },
    ]);
    expect(PANEL_ID).toBe("history.panel");
  });

  it("registers Preferences toggles for what each step changed and the hover preview, on unless turned off", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.settingsSections).toHaveLength(1);
    expect(rig.settingsSections[0].fields).toEqual([
      expect.objectContaining({ key: SHOW_CHANGES_KEY, type: "boolean", default: true }),
      expect.objectContaining({ key: PREVIEW_ON_HOVER_KEY, type: "boolean", default: true }),
    ]);
    expect(rig.settingsSections[0].fields[0].hint).toContain("602 changes");
  });

  it("registers one stylesheet for the panel's layout", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.stylesheets).toEqual([{ id: STYLESHEET_ID, css: HISTORY_CSS }]);
  });

  it("keeps its rules at zero specificity, below any stylesheet that restyles the panel", () => {
    const rules = HISTORY_CSS.split("\n").filter((line) => line.trim() !== "");
    expect(rules.length).toBeGreaterThan(0);
    expect(rules.filter((line) => !line.startsWith(":where("))).toEqual([]);
  });
});
