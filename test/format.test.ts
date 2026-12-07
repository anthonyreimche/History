// How a step's changes read in the History list: a short detail beside the
// step's label, and one line per change when the step is hovered.

import { describe, expect, it } from "vitest";
import { describeChange, describeStep, settingName, stepDetail } from "../src/format";
import type { SettingChange } from "../src/diff";
import type { ParamDescriptor } from "../src/safelight";
import { descriptor } from "./support/fixtures";

const DESCRIPTORS: Record<string, ParamDescriptor> = {
  "toneeq.shadows": descriptor({
    qualifiedKey: "toneeq.shadows",
    localKey: "shadows",
    stageId: "toneeq",
    stageName: "Tone Equalizer",
    extensionName: "Tone Equalizer",
    default: 0,
    label: "Shadows",
  }),
  "glow.radiusPx": descriptor({
    qualifiedKey: "glow.radiusPx",
    localKey: "radiusPx",
    stageId: "glow",
    stageName: "Glow",
    extensionName: "Glow",
    default: 1,
  }),
  "glow.glowAmount": descriptor({
    qualifiedKey: "glow.glowAmount",
    localKey: "glowAmount",
    stageId: "glow",
    stageName: "Glow",
    extensionName: "Glow",
    default: 1,
    label: "Glow amount",
  }),
  "lens.cropScale": descriptor({
    qualifiedKey: "lens.cropScale",
    localKey: "cropScale",
    stageId: "lens",
    stageName: "Lens Distortion",
    extensionName: "Lens Correction",
    default: 1,
    label: "Crop scale",
    computed: true,
  }),
  "negative.stock": descriptor({
    qualifiedKey: "negative.stock",
    localKey: "stock",
    stageId: "negative",
    stageName: "Film Negative",
    extensionName: "Film Negative",
    default: 0,
    label: "Film type",
    display: { options: ["Off", "Colour", "B&W"] },
  }),
};
const describe_ = (key: string) => DESCRIPTORS[key];

const param = (key: string, before: unknown, after: unknown): SettingChange => ({ kind: "param", key, before, after });
const bag = (key: string, before: unknown, after: unknown): SettingChange => ({ kind: "bag", key, before, after });

describe("settingName", () => {
  it("names core settings from their keys, in Canadian spelling", () => {
    expect(settingName(param("exposure", 0, 1), describe_)).toBe("Exposure");
    expect(settingName(param("luminanceNRDetail", 0, 1), describe_)).toBe("Luminance NR detail");
    expect(settingName(param("colorGrading", 0, 1), describe_)).toBe("Colour grading");
    expect(settingName(param("hsl", 0, 1), describe_)).toBe("HSL");
  });

  it("names extension values by their tool and slider label", () => {
    expect(settingName(bag("toneeq.shadows", 0, 1), describe_)).toBe("Tone Equalizer › Shadows");
  });

  it("drops the tool's name when the label already starts with it", () => {
    expect(settingName(bag("glow.glowAmount", 0, 1), describe_)).toBe("Glow amount");
  });

  it("falls back to the key when a value has no label, or its extension is gone", () => {
    expect(settingName(bag("glow.radiusPx", 0, 1), describe_)).toBe("Glow › Radius px");
    expect(settingName(bag("gone.stage.someValue", 0, 1), describe_)).toBe("Some value");
  });
});

describe("describeChange", () => {
  it("shows a value before and after", () => {
    expect(describeChange(param("exposure", 0, 0.5), describe_)).toBe("Exposure: 0 → 0.5");
    expect(describeChange(bag("toneeq.shadows", -3, 12), describe_)).toBe("Tone Equalizer › Shadows: -3 → 12");
  });

  it("rounds to two decimals", () => {
    expect(describeChange(param("tint", 0.123456, 1 / 3), describe_)).toBe("Tint: 0.12 → 0.33");
  });

  it("shows switches as On and Off, and a value not set as a dash", () => {
    expect(describeChange(param("guidedLines", false, true), describe_)).toBe("Guided lines: Off → On");
    expect(describeChange(param("crop", { x: 0 }, undefined), describe_)).toBe("Crop edited");
    expect(describeChange(bag("gone.stage.amount", undefined, 4), describe_)).toBe("Amount: — → 4");
    expect(describeChange(param("uprightMode", "off", "auto"), describe_)).toBe("Upright mode: off → auto");
  });

  it("shows an extension value not stored yet at its tool's default", () => {
    expect(describeChange(bag("toneeq.shadows", undefined, 4), describe_)).toBe("Tone Equalizer › Shadows: 0 → 4");
    expect(describeChange(bag("toneeq.shadows", 4, undefined), describe_)).toBe("Tone Equalizer › Shadows: 4 → 0");
  });

  it("says a curve, crop or other compound value was edited", () => {
    expect(describeChange(param("toneCurve", { rgb: [] }, { rgb: [1] }), describe_)).toBe("Tone curve edited");
    expect(describeChange(param("crop", undefined, { x: 0 }), describe_)).toBe("Crop edited");
  });

  it("says what happened to a mask", () => {
    expect(describeChange({ kind: "mask", id: "m1", name: "Sky", change: "added" }, describe_)).toBe("Mask “Sky” added");
    expect(describeChange({ kind: "mask", id: "m1", name: "", change: "removed" }, describe_)).toBe("Mask removed");
  });
});

describe("stepDetail", () => {
  it("is empty for a step that changed nothing", () => {
    expect(stepDetail([], describe_)).toBe("");
  });

  it("shows how far a single number moved, signed", () => {
    expect(stepDetail([param("exposure", 0.25, 0.75)], describe_)).toBe("+0.5");
    expect(stepDetail([bag("toneeq.shadows", 10, -2)], describe_)).toBe("-12");
    expect(stepDetail([bag("toneeq.shadows", undefined, 4)], describe_)).toBe("+4");
    expect(stepDetail([bag("gone.stage.amount", undefined, 4)], describe_)).toBe("4");
  });

  it("is empty for a single change that isn't a number", () => {
    expect(stepDetail([param("toneCurve", {}, { rgb: [] })], describe_)).toBe("");
  });

  it("counts several changes", () => {
    expect(stepDetail([param("exposure", 0, 1), param("contrast", 0, 1), param("tint", 0, 1)], describe_)).toBe("3 changes");
  });

  it("leaves out an extension value first stored at its registered default", () => {
    const changes = [bag("toneeq.shadows", undefined, 0), bag("glow.radiusPx", 1, undefined), bag("glow.glowAmount", 1, 30)];
    expect(stepDetail(changes, describe_)).toBe("+29");
  });

  it("leaves out a value its extension works out for each photo, which is never an edit", () => {
    const changes = [bag("lens.cropScale", 1, 1.00039), bag("glow.glowAmount", 1, 30)];
    expect(stepDetail(changes, describe_)).toBe("+29");
  });
});

// Core's api.params.format (Safelight 3.2.10) as a stand-in: Tone Equalizer's
// shadows show ×10 with a unit; other extension values show as stored.
const format_ = (key: string, value: number, options?: { change?: boolean }) => {
  const named = DESCRIPTORS[key]?.display?.options?.[value];
  if (!options?.change && typeof named === "string") return named;
  const shown = key === "toneeq.shadows" ? value * 10 : value;
  const text = options?.change && shown > 0 ? `+${shown}` : String(shown);
  return key === "toneeq.shadows" ? `${text} u` : text;
};

describe("with core's slider units", () => {
  it("shows an extension value's change as its slider shows it, signed", () => {
    expect(stepDetail([bag("toneeq.shadows", 10, -2)], describe_, undefined, format_)).toBe("-120 u");
    expect(stepDetail([bag("toneeq.shadows", undefined, 4)], describe_, undefined, format_)).toBe("+40 u");
  });

  it("names the choice a value with named options moved to, not how far its number moved", () => {
    expect(stepDetail([bag("negative.stock", 0, 1)], describe_, undefined, format_)).toBe("Colour");
    expect(stepDetail([bag("negative.stock", 2, 1)], describe_, undefined, format_)).toBe("Colour");
    expect(describeChange(bag("negative.stock", undefined, 2), describe_, format_)).toBe("Film Negative › Film type: Off → B&W");
  });

  it("shows an extension value before and after as its slider shows them", () => {
    expect(describeChange(bag("toneeq.shadows", -3, 12), describe_, format_)).toBe("Tone Equalizer › Shadows: -30 u → 120 u");
    expect(describeStep(1, [bag("toneeq.shadows", undefined, 4)], describe_, undefined, format_)).toBe("Tone Equalizer › Shadows: 0 u → 40 u");
  });

  it("keeps core settings, switches and values of extensions that are gone as before", () => {
    expect(stepDetail([param("exposure", 0.25, 0.75)], describe_, undefined, format_)).toBe("+0.5");
    expect(stepDetail([bag("gone.stage.amount", undefined, 4)], describe_, undefined, format_)).toBe("4");
    expect(describeChange(bag("gone.stage.amount", undefined, 4), describe_, format_)).toBe("Amount: — → 4");
    expect(describeChange(param("tint", 0.123456, 1 / 3), describe_, format_)).toBe("Tint: 0.12 → 0.33");
  });
});

describe("describeStep", () => {
  it("says the first step is the photo as opened", () => {
    expect(describeStep(0, [], describe_)).toBe("The photo as opened");
  });

  it("says a later step changed nothing it can show", () => {
    expect(describeStep(2, [], describe_)).toBe("No settings changed");
  });

  it("lists a step's changes, one per line, and counts the rest past twelve", () => {
    const changes = Array.from({ length: 14 }, (_, i) => param(`value${i}`, 0, 1));
    const lines = describeStep(3, changes, describe_).split("\n");
    expect(lines).toHaveLength(13);
    expect(lines[0]).toBe("Value0: 0 → 1");
    expect(lines[12]).toBe("and 2 more");
  });

  it("lists only what moved, not extension values first stored at their default", () => {
    const changes = [bag("toneeq.shadows", undefined, 0), bag("glow.glowAmount", 1, 30), bag("glow.radiusPx", undefined, 1)];
    expect(describeStep(1, changes, describe_)).toBe("Glow amount: 1 → 30");
  });

  it("says nothing changed when every value was only stored at its default", () => {
    expect(describeStep(1, [bag("toneeq.shadows", undefined, 0)], describe_)).toBe("No settings changed");
  });

  it("leaves out a value its extension works out for each photo", () => {
    const changes = [bag("lens.cropScale", 1, 1.00039), bag("glow.glowAmount", 1, 30)];
    expect(describeStep(1, changes, describe_)).toBe("Glow amount: 1 → 30");
  });

  it("lists the changes of the extension that made the step first, so they show past twelve", () => {
    const changes = [...Array.from({ length: 14 }, (_, i) => param(`value${i}`, 0, 1)), bag("glow.glowAmount", 1, 30)];
    const lines = describeStep(1, changes, describe_, "glow").split("\n");
    expect(lines[0]).toBe("Glow amount: 1 → 30");
    expect(lines[1]).toBe("Value0: 0 → 1");
    expect(lines[12]).toBe("and 3 more");
  });
});
