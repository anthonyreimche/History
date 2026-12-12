// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// History in the interface's language (Safelight 3.2.11, #326). Its text is
// keyed by the English: the panel reads it through api.i18n, and what it
// registers (the panel's title, Preferences ▸ Extensions ▸ History) Safelight
// translates under the same keys. Every locale file translates every key the
// extension shows; en.json holds only the English plural forms. Step labels
// stay as stored, in English, because they are saved with the edit.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HistoryPanel, TAB_KEY } from "../src/HistoryPanel";
import { activate } from "../src/index";
import { React, initRuntime } from "../src/rt";
import type { EditSnapshot } from "../src/safelight";
import manifest from "../safelight.json";
import { fakeApi, snapshot, type Message, type Rig } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, Message> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const forms = (message: Message): string[] =>
  typeof message === "string" ? [message] : Object.values(message).filter((form) => form !== undefined);
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const SKY = { id: "sky", name: "Sky", opacity: 1 };
const UNNAMED = { id: "m2", name: "", opacity: 1 };
const MANY = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`setting${i}`, i + 1]));

/** A history with every kind of change the list words: masks added, edited and
 *  removed, named and not; a switch; a compound value; past twelve changes; and
 *  a step that changed nothing. */
const HISTORY: EditSnapshot[] = [
  snapshot("Original", { exposure: 0, guidedLines: false, masks: [] }),
  snapshot("Add masks", { exposure: 0, guidedLines: false, masks: [SKY, UNNAMED] }, {}, { source: "masking" }),
  snapshot("Mask opacity", {
    exposure: 0,
    guidedLines: false,
    masks: [{ ...SKY, opacity: 0.5 }, { ...UNNAMED, opacity: 0.5 }],
  }),
  snapshot("Remove masks", { exposure: 0, guidedLines: false, masks: [] }),
  snapshot("Preset", { exposure: 0, guidedLines: true, crop: { x: 0 }, ...MANY, masks: [] }),
  snapshot("Exposure", { exposure: 0.5, guidedLines: true, crop: { x: 0 }, ...MANY, masks: [] }),
  snapshot("Nothing", { exposure: 0.5, guidedLines: true, crop: { x: 0 }, ...MANY, masks: [] }),
];

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(cleanup);

function mount(options: Parameters<typeof fakeApi>[0] = {}): Rig {
  const rig = fakeApi({ names: { masking: "Masking" }, ...options });
  initRuntime(rig.api);
  render(<HistoryPanel />);
  return rig;
}

/** Each state the panel has, one rig apiece. */
const STATES: (() => Rig)[] = [
  () => mount(),
  () => {
    const rig = fakeApi({ history: HISTORY });
    rig.develop.setState({ editError: "unreadable" });
    initRuntime(rig.api);
    render(<HistoryPanel />);
    return rig;
  },
  () => mount({ history: HISTORY }),
  () => mount({ history: HISTORY, settings: { [TAB_KEY]: "local" } }),
  () => mount({ history: HISTORY.slice(0, 1), settings: { [TAB_KEY]: "local" } }),
];

/** Every key History shows: what it registers, and what its panel asks for in
 *  every state it has. */
function shownKeys(): Set<string> {
  const keys = new Set<string>([manifest.name]);
  const registered = fakeApi();
  activate(registered.api);
  for (const p of registered.panels) keys.add(p.title);
  for (const s of registered.settingsSections) {
    if (s.title) keys.add(s.title);
    for (const f of s.fields) {
      keys.add(f.label);
      if (f.hint) keys.add(f.hint);
    }
  }
  for (const state of STATES) {
    for (const k of state().asked) keys.add(k);
    cleanup();
  }
  return keys;
}

describe("History in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("asks for every wording of a change, so the check below covers them", () => {
    const keys = shownKeys();
    for (const k of [
      "Mask “{name}” added",
      "Mask added",
      "Mask “{name}” edited",
      "Mask edited",
      "Mask “{name}” removed",
      "Mask removed",
      "{name} edited",
      "{name}: {before} → {after}",
      "On",
      "Off",
      "and {count} more",
      "{count} changes",
      "The photo as opened",
      "No settings changed",
      "This photo's history couldn't be read.",
      "No photo open",
      "No extension has changed this photo yet",
      "{name} history",
      "{name} before its first step",
    ]) {
      expect(keys.has(k), k).toBe(true);
    }
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available.filter((c) => c !== "en")) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) for (const form of forms(table[k])) expect(placeholders(form), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("gives English only the plural forms of keys it shows", () => {
    const keys = shownKeys();
    for (const [k, message] of Object.entries(locale("en"))) {
      expect(keys.has(k), k).toBe(true);
      expect(typeof message, k).toBe("object");
      for (const form of forms(message)) expect(placeholders(form), k).toEqual(placeholders(k));
    }
  });

  it("names its tabs and words each step's changes in the language in use, keeping step labels as stored", () => {
    const fr = locale("fr");
    mount({ history: HISTORY, language: "fr", messages: fr });
    expect(screen.getByRole("button", { name: String(fr.Global) })).toBeTruthy();
    expect(screen.getByRole("button", { name: String(fr.Local) })).toBeTruthy();
    expect(screen.getByRole("list", { name: String(fr["Edit history"]) })).toBeTruthy();
    const added = screen.getByText("Add masks").closest("button");
    expect(added?.querySelector("[data-part=detail]")?.textContent).toBe("2 modifications");
    expect(added?.title).toBe("Masque « Sky » ajouté\nMasque ajouté");
    expect(screen.queryByText("2 changes")).toBeNull();
  });

  it("says no photo is open in the language in use", () => {
    const de = locale("de");
    mount({ language: "de", messages: de });
    expect(screen.getByText(String(de["No photo open"]))).toBeTruthy();
  });
});
