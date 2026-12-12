// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// How a step's changes read in the list: a short detail beside its label, and a
// line per change when it is hovered.

import { sameValue, type SettingChange, type StepChange } from "./diff";
import type { ParamDescriptor, ParamFormatOptions, SafelightAPI } from "./safelight";

export type DescribeParam = (qualifiedKey: string) => ParamDescriptor | undefined;
/** api.params.format: an extension value in its slider's units. Cores before
 *  Safelight 3.2.10 have none, and the stored value shows. */
export type FormatParam = SafelightAPI["params"]["format"];
/** api.i18n.t: a message in the interface's language, keyed by its English. */
export type Translate = SafelightAPI["i18n"]["t"];

/** The English text, its placeholders filled, for callers with no api.i18n. */
const english: Translate = (key, values) =>
  key.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

const MOST_LINES = 12;
const ACRONYMS = new Set(["hsl", "nr", "wb", "ev", "lut", "rgb", "ca"]);

/** "luminanceNRDetail" → "Luminance NR detail", in Canadian spelling. */
export function humanize(key: string): string {
  const words = key
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => (ACRONYMS.has(word.toLowerCase()) ? word.toUpperCase() : word.toLowerCase()))
    .map((word) => word.replace(/^colo(?=r)/, "colou"));
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A setting's name: a core setting from its key, an extension value as
 *  "Tool › Label" from what its extension registered. */
export function settingName(change: SettingChange, describe: DescribeParam): string {
  if (change.kind === "param") return humanize(change.key);
  const descriptor = describe(change.key);
  if (!descriptor) return humanize(change.key.slice(change.key.lastIndexOf(".") + 1));
  const label = descriptor.label ?? humanize(descriptor.localKey);
  return label.startsWith(descriptor.stageName) ? label : `${descriptor.stageName} › ${label}`;
}

/** A change's values as a stage reads them: an extension value the edit holds
 *  none of is at its registered default. */
function values(change: SettingChange, describe: DescribeParam): [before: unknown, after: unknown] {
  if (change.kind === "param") return [change.before, change.after];
  const fallback = describe(change.key)?.default;
  return [change.before ?? fallback, change.after ?? fallback];
}

/** Whether a change is an edit: an extension value first stored at its
 *  registered default changed nothing a stage sees, and a value its extension
 *  works out for each photo (`computed`) is never an edit. */
function isEdit(change: StepChange, describe: DescribeParam): boolean {
  if (change.kind !== "bag") return true;
  return !describe(change.key)?.computed && !sameValue(...values(change, describe));
}

/** A step's edits, those of `source` (the extension that made the step) first
 *  so its own change leads the list. */
function effective(changes: readonly StepChange[], describe: DescribeParam, source?: string): readonly StepChange[] {
  const edits = changes.filter((change) => isEdit(change, describe));
  if (!source) return edits;
  const isOwn = (change: StepChange) => change.kind === "bag" && describe(change.key)?.extensionId === source;
  return [...edits.filter(isOwn), ...edits.filter((change) => !isOwn(change))];
}

/** A plain value as shown, or null for a curve, crop or other compound value.
 *  `unitsOf` shows a number in its slider's units. */
function shown(value: unknown, unitsOf?: (value: number) => string, t: Translate = english): string | null {
  if (value === undefined || value === null) return "—";
  if (typeof value === "number") return unitsOf ? unitsOf(value) : String(Math.round(value * 100) / 100);
  if (typeof value === "boolean") return value ? t("On") : t("Off");
  if (typeof value === "string" && value.length <= 24) return value;
  return null;
}

/** How `format` shows a change's numbers, for an extension value whose
 *  extension is still installed to say how its slider shows them. */
function formatterOf(change: SettingChange, describe: DescribeParam, format?: FormatParam) {
  if (!format || change.kind !== "bag" || !describe(change.key)) return undefined;
  return (value: number, options?: ParamFormatOptions) => format(change.key, value, options);
}

/** A mask's change, a whole message apiece so each language words it its own way. */
const MASK_CHANGES = {
  added: { named: "Mask “{name}” added", unnamed: "Mask added" },
  removed: { named: "Mask “{name}” removed", unnamed: "Mask removed" },
  edited: { named: "Mask “{name}” edited", unnamed: "Mask edited" },
} as const;

export function describeChange(
  change: StepChange,
  describe: DescribeParam,
  format?: FormatParam,
  t: Translate = english,
): string {
  if (change.kind === "mask") {
    const message = MASK_CHANGES[change.change];
    return change.name ? t(message.named, { name: change.name }) : t(message.unnamed);
  }
  const name = settingName(change, describe);
  const unitsOf = formatterOf(change, describe, format);
  const [before, after] = values(change, describe).map((value) => shown(value, unitsOf, t));
  return before === null || after === null
    ? t("{name} edited", { name })
    : t("{name}: {before} → {after}", { name, before, after });
}

/** Beside a step's label: how far a single number moved, the choice a value
 *  with named options moved to, or how many things changed. */
export function stepDetail(
  stepChanges: readonly StepChange[],
  describe: DescribeParam,
  source?: string,
  format?: FormatParam,
  t: Translate = english,
): string {
  const changes = effective(stepChanges, describe, source);
  if (changes.length > 1) return t("{count} changes", { count: changes.length });
  const [change] = changes;
  if (!change || change.kind === "mask") return "";
  const [before, after] = values(change, describe);
  if (typeof after !== "number") return "";
  const unitsOf = formatterOf(change, describe, format);
  if (typeof before !== "number" || describe(change.key)?.display?.options) return shown(after, unitsOf, t) ?? "";
  if (unitsOf) return unitsOf(after - before, { change: true });
  const moved = Math.round((after - before) * 100) / 100;
  return moved > 0 ? `+${moved}` : String(moved);
}

/** A step's hover text: a line per change, `source`'s own first, the rest
 *  counted past twelve. */
export function describeStep(
  index: number,
  stepChanges: readonly StepChange[],
  describe: DescribeParam,
  source?: string,
  format?: FormatParam,
  t: Translate = english,
): string {
  if (index === 0) return t("The photo as opened");
  const changes = effective(stepChanges, describe, source);
  if (changes.length === 0) return t("No settings changed");
  const lines = changes.slice(0, MOST_LINES).map((change) => describeChange(change, describe, format, t));
  if (changes.length > MOST_LINES) lines.push(t("and {count} more", { count: changes.length - MOST_LINES }));
  return lines.join("\n");
}
