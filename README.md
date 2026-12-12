# History for Safelight

A Develop **History** panel in two tabs:

- **Global:** every step of the photo you are editing, oldest first, from the
  photo as opened to your latest change.
- **Local:** only the steps one extension made, such as Basic or HSL. The
  dropdown follows the extension you edited last; pick another to see its
  steps instead, until you edit with a different one. Clicking a local step
  moves only that extension's settings back or forward, as a new step, and
  keeps every other tool's later edits.

On the Global tab:

- **Go to any step:** click it. The photo shows the edit as it was after that
  step, the same as pressing Undo or Redo that many times, but in one move.
- **The steps after it stay**, dimmed, so you can go forward again, until you
  make a new change. That change starts a new step and drops the dimmed ones,
  as Undo and Redo always do.
- **Preview a step:** point at it, or move to it with the keyboard. The photo
  shows as it was after that step, and moving off puts your current edit back. Nothing in the photo or its
  history changes, and clicking still goes to the step. The Local tab doesn't
  preview. Turn it off with **Preview a step on hover** in Preferences ▸
  Extensions ▸ History.
- **What each step changed** shows beside it: how far a single slider moved,
  or how many settings changed. A tool whose control sets several values at
  once can say what it did instead, such as "Near 20% · Far 60%". Hover a step for the full list, such as
  "Exposure: 0 → 0.5" or "Mask “Sky” edited", the tool's own change first.
  Values a tool works out for each photo, such as lens corrections, aren't
  edits and aren't listed. To keep the list to labels
  alone, turn off **Show what each step changed** in Preferences ▸
  Extensions ▸ History; hovering a step still lists its changes.

The tab you pick is remembered. In a mask the extension didn't add, a local
step takes back only that extension's own settings: going back on Basic after
it changed a mask's exposure puts the exposure back and keeps the mask, with
its opacity and any other tool's later changes. A mask the extension added or
removed itself goes or comes back whole.

Both lists are the photo's own undo history, so they agree with Undo and Redo,
the keyboard shortcuts and other windows, and keep as many steps as Safelight
keeps. Safelight records which extension made each step from 3.2.8 on, so
steps made before then show only on the Global tab. The extension stores
nothing of its own but the tab: it works out what changed between
neighbouring steps and keeps only those differences while you edit.

Needs Safelight 3.2.11 or later.

## Languages

From 1.4.0, on Safelight 3.2.11 or newer, the panel, what each step changed and Preferences ▸ Extensions ▸ History follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. Step names stay as they were saved with the edit, in English, and so do the names of core settings in a step's changes.

## Development

```bash
npm install
npm run typecheck
npm run build    # dist/index.js, the file Safelight loads
npm test         # vitest; the bundle checks read dist/, so build first
npm run check    # all three, in that order
```

Safelight hands the extension its own React through `api.react`, so the
bundle never includes React. `src/safelight.d.ts` mirrors the part of the
app's extension API the extension uses.

## Licence

GPL-3.0-only with an attribution term (GPL v3 §7b), the same licence as Safelight; see LICENSE. Copyright (C) 2026 Anthony Reimche.
