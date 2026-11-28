# MRU Tab Switcher

Language: English | [简体中文](README.zh-CN.md)

A Chromium (Microsoft Edge / Google Chrome) Manifest V3 extension that lets you switch
tabs by **most-recently-used (MRU) order** instead of the tab bar's physical order —
behaving like browser history back/forward, but over your tab-click history.

- **Prev** (`Alt+Z`) walks *back* toward older tabs you used.
- **Next** (`Alt+X`) walks *forward* toward newer tabs.
- **Overlay** (`Alt+Q`) pops a **centered** MRU list in the middle of the page; navigate with arrows and press Enter to switch.
- A **toolbar popup** shows the current window's tabs in most-recently-used order; click any entry to jump straight to it.

Repeatedly pressing Prev keeps going deeper into history without reshuffling the
order, so you can navigate several steps back and then forward again. As soon as you
switch tabs manually, that tab jumps to the top of the history and the position resets.

## Features

- Per-window MRU history (navigation never jumps focus to another window).
- History back/forward semantics: stepping does not reshuffle the stack.
- Toolbar popup listing tabs in MRU order (favicon + title + URL), with the current tab marked; click to activate.
- Centered on-page overlay (`Alt+Q`) with keyboard navigation (↑/↓ or j/k, Enter to switch, Esc/click-outside to close); pressing the shortcut again closes it.
- Configurable popup size: choose how many recent tabs the popup shows (5 / 8 / 10 / 15 / 20 / All), default **8**, saved to `chrome.storage.sync`.
- Survives the MV3 service worker going idle (state kept in `chrome.storage.session`).
- Handles tab close, tab detach/move-between-windows, and window close.
- Zero runtime dependencies. Pure-logic core is fully unit-tested.

## Project structure

```
mru-tab-switcher/
├── manifest.json              # MV3 manifest: permissions, commands, action popup, module worker
├── package.json               # test script (node:test), ESM
├── src/
│   ├── windowHistory.js       # Pure MRU model (no browser APIs) — unit-testable
│   ├── mruManager.js          # Orchestration: persistence + chrome API (browser injected)
│   ├── settings.js            # Popup preferences (limit) in chrome.storage.sync — unit-testable
│   ├── background.js          # Thin entry point: wires events, injects overlay, answers messages
│   ├── overlay.js             # Content script: centered on-page switcher (Shadow DOM, keyboard nav)
│   ├── popup.html             # Toolbar popup markup
│   ├── popup.css              # Popup styles (light/dark aware)
│   └── popup.js               # Popup logic: fetch MRU list, render, click-to-activate
└── test/
    ├── windowHistory.test.js  # Unit tests for the pure model
    └── mruManager.test.js     # Integration tests with a fake browser facade
```

The design separates three concerns so the logic can be tested without a browser:

1. **`WindowHistory`** — a plain class holding the stack + pointer with no side effects.
2. **`MruManager`** — owns per-window histories, persistence, the "expected
   activation" trick that distinguishes user tab switches from our own navigation, and
   `getOrderedTabIds()` used by the popup. All browser access goes through an injected
   facade (`chrome` in production, a fake in tests).
3. **`background.js`** — registers event listeners, delegates to the manager, injects the
   overlay content script on the `toggle-switcher` command, and answers the `getMruList` /
   `setPopupLimit` / `activateTab` messages.

Both the popup (`popup.*`) and the on-page overlay (`overlay.js`) are plain views: they ask
the background worker for the MRU list and render it. The overlay is centered via a fixed,
flexbox-centered backdrop and isolated from the host page using **Shadow DOM**. Tab
titles/URLs are inserted via `textContent` (never `innerHTML`) to avoid markup injection
from page-controlled titles.

## Install (load unpacked)

### Microsoft Edge
1. Open `edge://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this folder.

### Google Chrome
1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this folder.

## Shortcuts

Default keys:

| Action | Shortcut |
| ------ | -------- |
| Open centered overlay switcher | `Alt+Q` |
| Previous (older) tab | `Alt+Z` |
| Next (newer) tab     | `Alt+X` |

Open **Settings** from the toolbar popup to see the active shortcuts. Select **Edit in browser** to change them.

## Usage

1. Open three or more tabs and click through them, e.g. **A → B → C**.
2. Hold **Alt** and press **Z** to open a multi-tab preview in recent-use order. The current tab is marked and the target is highlighted. Press **Z** again to highlight the next older tab.
3. While holding **Alt**, press **X** to move toward newer tabs. Release **Alt** to activate the previewed tab, or press **Esc** to cancel.
4. Manually click any tab: it becomes the newest entry and the history position resets.
5. Press `Alt+Q` to open the **centered overlay** in the middle of the page. The last-used
   tab is preselected, so a single **Enter** switches back. Use ↑/↓ (or j/k) to move,
   Enter to switch, Esc or click outside to close. Pressing `Alt+Q` again also closes it.
6. Click the toolbar icon to open the popup and see the MRU order; click any row to jump to
   that tab. Use the **Show** selector at the bottom to change how many recent tabs are
   listed (default 8).

## Testing

Requires Node.js 18+ (uses the built-in `node:test` runner — no install step).

```bash
npm test
```

## Limitations

- Chromium MV3 only. Firefox would need a manifest tweak and a `browser.*` polyfill.
- The centered overlay is injected into the page, so it **cannot appear on restricted
  pages** — browser-internal URLs (`edge://`, `chrome://`), the extensions/web store, the
  PDF viewer, and the default new-tab page forbid content-script injection. On those pages
  the `Alt+Q` shortcut does nothing; use the toolbar popup or `Alt+Z`/`Alt+X` instead.
- Prev and Next switch directly on pages that block injection. When the page receives no keyboard events after the preview opens, a short timer commits the preview.
- History is per-window by design and does not persist across full browser restarts
  (session storage is cleared); each window is re-seeded with its active tab on startup.
