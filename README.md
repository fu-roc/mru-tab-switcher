<p align="center">
  <img src="icons/icon-128.png" width="88" height="88" alt="" />
</p>

<h1 align="center">MRU Tab Switcher</h1>

<p align="center">
  <strong>Preview your recent tabs. Release the shortcut to switch.</strong><br />
  For Microsoft Edge and Google Chrome
</p>

<p align="center">
  <a href="#quick-install">Install</a>
  &nbsp;·&nbsp;
  <a href="#shortcuts">Shortcuts</a>
  &nbsp;·&nbsp;
  <a href="#troubleshooting">Troubleshooting</a>
  &nbsp;·&nbsp;
  <a href="README.zh-CN.md">简体中文</a>
</p>

## See where the shortcut will take you

Say you’ve visited **Inbox → Pull request → Design doc** in the same window. Hold <kbd>Alt</kbd> on the design doc and press <kbd>Z</kbd>. The preview opens with **Pull request** highlighted while you stay on the design doc.

```mermaid
flowchart LR
    C["Design doc"] -->|"Z: older"| B["Pull request"]
    B -->|"Z"| A["Inbox"]
    A -->|"X: newer"| B
    B -->|"X"| C
```

Press **Z** again to highlight **Inbox**, or press **X** to return to **Pull request**. Release **Alt** to open the highlighted tab. Press **Esc** to cancel.

Switching with these shortcuts preserves the history order. Clicking a tab in the browser’s tab bar moves it to the front. Each window has its own history.

## Quick install

1. [Download the ZIP](https://github.com/fu-roc/mru-tab-switcher/archive/refs/heads/main.zip) and extract it.
2. In Edge, open `edge://extensions`. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode**, select **Load unpacked**, and choose the folder containing [`manifest.json`](manifest.json).
4. Pin **MRU Tab Switcher** from the browser’s Extensions menu if you want it visible on the toolbar.

<details>
<summary>Install with Git or reload after an update</summary>

```sh
git clone https://github.com/fu-roc/mru-tab-switcher.git
```

Load the cloned folder using the same steps. After pulling new source files, go back to the extensions page and click **Reload** for MRU Tab Switcher.

</details>

## Shortcuts

| Default | Action |
| :--- | :--- |
| <kbd>Alt</kbd> + <kbd>Z</kbd> | Preview an older tab. |
| <kbd>Alt</kbd> + <kbd>X</kbd> | Preview a newer tab. At the newest entry, the preview keeps the current tab selected. |
| <kbd>Alt</kbd> + <kbd>Q</kbd> | Open the centered list. Use <kbd>↑</kbd> / <kbd>↓</kbd> or <kbd>J</kbd> / <kbd>K</kbd> to select and <kbd>Enter</kbd> to switch. |
| Click the extension icon | Open the toolbar popup and click a tab to switch directly. |

Close the centered list with **Esc**, a click outside it, or **Alt+Q** again.

**Change keys** from the toolbar popup under **Settings → Edit in browser**. The settings page shows the active bindings and marks unassigned shortcuts.

**Change the list length** using **Tabs to show** in the popup. Choose **5**, **8** (default), **10**, **15**, **20**, or **All**. This also controls the `Alt+Q` list. The hold-and-release preview uses the full history for the current window.

## Troubleshooting

<details>
<summary><strong>Alt+X says “No newer tab”</strong></summary>

You’re already at the newest entry. Use **Alt+Z** to step back before trying **Alt+X** again.

</details>

<details>
<summary><strong>The shortcut has no effect on a normal webpage</strong></summary>

Open **Settings** and check the binding. If it shows **Unassigned** or is already used by another extension, choose a different combination in the browser’s shortcuts manager. Visit a few tabs in the same window to build a history.

</details>

<details>
<summary><strong>The preview is missing on a browser page</strong></summary>

Internal pages, extension stores, the built-in PDF viewer, and the default new-tab page can block on-page panels. Use the toolbar popup there. The previous and next shortcuts can still switch directly when a target exists.

</details>

<details>
<summary><strong>The switch is delayed or history is empty after restart</strong></summary>

If the preview receives no keyboard event, an approximately 750 ms fallback can apply it. History is stored for the current browser session. After a full restart, visit some tabs to build it again.

</details>

## Development

The extension loads directly from source. Use Node.js 18 or later to run the automated tests.

```sh
npm test
```

History lives in [`windowHistory.js`](src/windowHistory.js) and [`mruManager.js`](src/mruManager.js). The [background worker](src/background.js) handles browser events and loads the [preview](src/tabPreview.js) or [centered list](src/overlay.js). For shortcut changes, also test modifier release, **Esc** cancellation, and both ends of the history in Edge or Chrome.

<details>
<summary>Browser permissions and storage</summary>

| Permission | Used for |
| :--- | :--- |
| `tabs` | Reading titles, URLs, and icons, tracking activations, and switching tabs. |
| `storage` | Keeping history for the browser session and saving the list-size preference in sync storage. |
| `activeTab`, `scripting` | Displaying a panel on the active page when a shortcut is invoked. |

</details>
