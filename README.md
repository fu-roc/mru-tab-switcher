# MRU Tab Switcher

**Preview the tabs you used recently, then switch with a single key release.**

English · [简体中文](README.zh-CN.md)

MRU Tab Switcher is a browser extension for Microsoft Edge and Google Chrome. It tracks the tabs you activate in each window, so you can move backward and forward through your recent work. If you just went from a pull request to a design doc, the previous tab is the pull request wherever it sits in the tab bar.

## Choose how to switch

| Default shortcut | What it opens | How to switch |
| --- | --- | --- |
| `Alt+Z` | A multi-tab preview, with the next older entry highlighted | Keep holding **Alt** and press **Z** or **X** to move the highlight. Release **Alt** to switch, or press **Esc** to cancel. |
| `Alt+X` | The same preview, starting in the newer direction | Use this to walk forward after going back through tab history. At the newest entry, the panel says **No newer tab**. |
| `Alt+Q` | A centered tab list | Use **↑ / ↓** or **J / K** to select a tab and **Enter** to open it. Press **Esc**, click outside, or press `Alt+Q` again to close it. |
| Click the extension icon | A toolbar popup with tab icons, titles, and URLs | Click a row to open that tab, or choose **Settings** to view your shortcut bindings. |

The preview marks the current tab, highlights the pending target, and scrolls with the highlight.

## Install from source

1. [Download the repository ZIP](https://github.com/fu-roc/mru-tab-switcher/archive/refs/heads/main.zip) and extract it, or clone the repository.

   ```sh
   git clone https://github.com/fu-roc/mru-tab-switcher.git
   ```

2. Open the extensions page in your browser.

   | Browser | Address |
   | --- | --- |
   | Microsoft Edge | `edge://extensions` |
   | Google Chrome | `chrome://extensions` |

3. Turn on **Developer mode**, choose **Load unpacked**, and select the folder containing [`manifest.json`](manifest.json).
4. Open the browser’s Extensions menu and pin MRU Tab Switcher if you want to keep its icon visible.

After updating the source files, return to the extensions page and click **Reload** for MRU Tab Switcher.

## Try it in three tabs

Open three ordinary webpages in the same window and visit them in this order.

```text
A · Inbox  →  B · Pull request  →  C · Design doc
```

The tab history now starts with **C**, followed by **B** and **A**.

| Starting from C | Highlight or result |
| --- | --- |
| Hold **Alt**, press **Z** | **B · Pull request** is highlighted while you stay on C. |
| Keep holding **Alt**, press **Z** again | The highlight moves to **A · Inbox**. |
| Keep holding **Alt**, press **X** | The highlight returns to **B · Pull request**. |
| Release **Alt** | B becomes active. |
| Press `Alt+X` again and release | You move forward to C. |

A shortcut-driven switch preserves the order of the history. If you click **A** in the browser’s tab bar after using the shortcuts, A becomes the newest entry and starts a new backward/forward walk. Each browser window has its own history.

## Settings and display

- **Change a shortcut.** Open the toolbar popup, choose **Settings**, and click **Edit in browser**. Set the combination on the browser’s extensions shortcuts page. You can also open `edge://extensions/shortcuts` or `chrome://extensions/shortcuts` directly.
- **Change the list size.** Use **Tabs to show** at the bottom of the popup. The default is **8**, with **5**, **10**, **15**, **20**, and **All** also available. This setting applies to the toolbar popup and the `Alt+Q` list. The `Alt+Z` / `Alt+X` preview uses the full tracked history for the current window.
- **Check the current binding.** The settings page shows the keys currently registered by the browser, including shortcuts marked **Unassigned**. The popup and settings page follow the system light or dark appearance.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Pressing `Alt+X` says there is no newer tab | You’re already at the most recently used entry. Use `Alt+Z` to step back, then `Alt+X` to step forward. |
| Neither preview nor the `Alt+Q` list appears on a browser page | Browser settings, extension stores, the built-in PDF viewer, and the default new-tab page can block script injection. Use the toolbar popup there. `Alt+Z` and `Alt+X` can switch directly when a target exists. |
| The shortcut does nothing on an ordinary webpage | Check the active binding under **Settings**. If it is unassigned or clashes with another extension, set a different key combination in the browser. Also check that you have activated more than one tab in the current window. |
| The switch happens after a short delay | If the page receives no key event after the preview opens, an approximately 750 ms fallback can apply the preview. |
| The history looks empty after restarting the browser | Tab history is stored for the current browser session. Visit a few tabs in the same window to build it again. |

## Data and permissions

| Manifest permission | Used for |
| --- | --- |
| `tabs` | Reading tab titles, URLs, icons, and activation events, and switching to a selected tab. |
| `storage` | Keeping tab history in session storage and saving the list-size preference in browser sync storage. |
| `activeTab`, `scripting` | Showing the preview or centered list on the active page when its shortcut is invoked. |

The extension runs directly from these source files with no build step or runtime package dependencies.

## Development

Use Node.js 18 or newer to run the tests.

```sh
npm test
```

| Source | Responsibility |
| --- | --- |
| [`src/windowHistory.js`](src/windowHistory.js) | MRU ordering, history position, and pruning. |
| [`src/mruManager.js`](src/mruManager.js) and [`src/background.js`](src/background.js) | Per-window history, Chrome API events, and shortcut handling. |
| [`src/tabPreview.js`](src/tabPreview.js) and [`src/overlay.js`](src/overlay.js) | Multi-tab preview and centered keyboard switcher. |
| [`src/popup.html`](src/popup.html) and [`src/options.html`](src/options.html) | Toolbar popup and shortcut settings. |
| [`test/`](test/) | Automated coverage for history, settings, and manager behavior with a mock browser. |

After changing shortcut behavior, also test the three-tab example in Edge or Chrome. Check both ends of the history, holding and releasing the modifier, and **Esc** cancellation. The Node tests exercise the extension logic with mock browser APIs. Shortcut delivery comes from the browser and operating system.
