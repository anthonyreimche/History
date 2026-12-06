// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The History section of Preferences ▸ Extensions, and the panel's live read
// of it.

import { React, api } from "./rt";
import type { SettingsContribution } from "./safelight";

export const SHOW_CHANGES_KEY = "showChanges";
export const PREVIEW_ON_HOVER_KEY = "previewOnHover";

export const HISTORY_SETTINGS: SettingsContribution = {
  title: "History",
  fields: [
    {
      key: SHOW_CHANGES_KEY,
      label: "Show what each step changed",
      hint: "Beside each step: how far a slider moved, or how many settings changed, such as “602 changes”. Hovering a step lists them either way.",
      type: "boolean",
      default: true,
    },
    {
      key: PREVIEW_ON_HOVER_KEY,
      label: "Preview a step on hover",
      hint: "Pointing at a step in the Global tab shows the photo as it was then, and moving off puts the current edit back. Nothing in the photo or its history changes.",
      type: "boolean",
      default: true,
    },
  ],
};

/** Whether the list shows each step's changes beside it, following the
 *  Preferences toggle as it is flipped in any window. */
export function useShowChanges(): boolean {
  return useSetting(SHOW_CHANGES_KEY, true);
}

/** Whether pointing at a step previews it, following the Preferences toggle. */
export function usePreviewOnHover(): boolean {
  return useSetting(PREVIEW_ON_HOVER_KEY, true);
}

/** One of the extension's stored values, followed as it changes in any window. */
export function useSetting<T>(key: string, fallback: T): T {
  return React.useSyncExternalStore(
    (notify) => api.settings.onChange((changed) => changed === key && notify()),
    () => api.settings.get(key, fallback),
  );
}
