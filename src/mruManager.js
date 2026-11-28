import { WindowHistory } from "./windowHistory.js";

const STORAGE_KEY = "mru_state";

/**
 * Orchestrates per-window {@link WindowHistory} instances: persistence to
 * session storage, distinguishing user tab switches from our own navigation,
 * and translating command intents into tab activations.
 *
 * All browser access goes through the injected `browser` facade (the real
 * `chrome` object in production, a fake in tests).
 */
export class MruManager {
  constructor(browser) {
    this.browser = browser;
    /** @type {Map<number, WindowHistory>} */
    this.histories = new Map();
    this.loaded = false;
    // The activation our own navigation is about to cause; lets onActivated
    // tell apart user switches (reshuffle) from our stepping (keep pointer).
    this.expected = null;
  }

  async load() {
    if (this.loaded) return;
    const res = await this.browser.storage.session.get(STORAGE_KEY);
    const raw = res[STORAGE_KEY] || {};
    this.histories = new Map(
      Object.entries(raw).map(([wid, data]) => [Number(wid), WindowHistory.fromJSON(data)])
    );
    this.loaded = true;
  }

  async save() {
    const obj = {};
    for (const [wid, hist] of this.histories) obj[wid] = hist.toJSON();
    await this.browser.storage.session.set({ [STORAGE_KEY]: obj });
  }

  getHistory(windowId) {
    let hist = this.histories.get(windowId);
    if (!hist) {
      hist = new WindowHistory();
      this.histories.set(windowId, hist);
    }
    return hist;
  }

  /** Handle a tab becoming active. Skips reshuffling when it was our own navigation. */
  async onActivated({ tabId, windowId }) {
    await this.load();
    const hist = this.getHistory(windowId);
    if (this.expected && this.expected.windowId === windowId && this.expected.tabId === tabId) {
      this.expected = null; // our navigation; pointer is already positioned.
    } else {
      hist.touch(tabId);
      this.expected = null;
    }
    await this.save();
  }

  /** Preview a step through the last-focused window's history, or switch directly if unavailable. */
  async onCommand(command, preview) {
    if (command !== "prev-tab" && command !== "next-tab") return;
    await this.load();
    const win = await this.browser.windows.getLastFocused({});
    const windowId = win.id;
    const hist = this.getHistory(windowId);

    const tabs = await this.browser.tabs.query({ windowId });
    hist.prune(new Set(tabs.map((t) => t.id)));

    const source = tabs.find((tab) => tab.active);
    if (source && !hist.stack.includes(source.id)) hist.touch(source.id);
    const start = source ? hist.stack.indexOf(source.id) : hist.pointer;
    const offset = command === "prev-tab" ? 1 : -1;
    const targetTabId = hist.stack[start + offset];
    if (source && preview) {
      const byId = new Map(tabs.map((tab) => [tab.id, tab]));
      const items = hist.stack.map((id) => {
        const { title, url, favIconUrl } = byId.get(id);
        return { id, title: title || url || "", url: url || "", favIconUrl: favIconUrl || "" };
      });
      if (await preview(source.id, items, start, offset)) return;
    }

    if (targetTabId == null) return;
    if (source) return this.confirmPreview(windowId, source.id, targetTabId);
    return this.activateHistoryTab(windowId, hist, targetTabId);
  }

  async confirmPreview(windowId, sourceTabId, targetTabId) {
    if (targetTabId === sourceTabId) return;
    await this.load();
    const focused = await this.browser.windows.getLastFocused({});
    if (focused.id !== windowId || focused.focused === false) return;
    const tabs = await this.browser.tabs.query({ windowId });
    if (!tabs.some((tab) => tab.id === sourceTabId && tab.active)) return;
    const hist = this.getHistory(windowId);
    hist.prune(new Set(tabs.map((tab) => tab.id)));
    if (!hist.stack.includes(targetTabId)) return;
    return this.activateHistoryTab(windowId, hist, targetTabId);
  }

  async activateHistoryTab(windowId, hist, targetTabId) {
    const previousTabId = hist.currentTabId;
    hist.pointer = hist.stack.indexOf(targetTabId);
    this.expected = { windowId, tabId: targetTabId };
    await this.save();
    try {
      await this.browser.tabs.update(targetTabId, { active: true });
    } catch (e) {
      // Target vanished between prune and update; drop it and stay put.
      this.expected = null;
      hist.remove(targetTabId);
      const previousIndex = hist.stack.indexOf(previousTabId);
      if (previousIndex >= 0) hist.pointer = previousIndex;
      await this.save();
    }
  }

  async onRemoved(tabId, removeInfo) {
    await this.load();
    if (removeInfo.isWindowClosing) {
      this.histories.delete(removeInfo.windowId);
    } else {
      for (const hist of this.histories.values()) hist.remove(tabId);
    }
    await this.save();
  }

  async onDetached(tabId, { oldWindowId }) {
    await this.load();
    const hist = this.histories.get(oldWindowId);
    if (hist) {
      hist.remove(tabId);
      await this.save();
    }
  }

  /** Seed each window with its current active tab so the first switch has a target. */
  async seed() {
    await this.load();
    const wins = await this.browser.windows.getAll({ populate: true });
    for (const win of wins) {
      const hist = this.getHistory(win.id);
      const active = (win.tabs || []).find((t) => t.active);
      if (active && !hist.stack.includes(active.id)) hist.touch(active.id);
    }
    await this.save();
  }

  /**
   * Return the current MRU order (newest-first) for a window, pruned to live tabs.
   * @returns {Promise<{ tabIds: number[], pointer: number }>}
   */
  async getOrderedTabIds(windowId) {
    await this.load();
    const hist = this.getHistory(windowId);
    const tabs = await this.browser.tabs.query({ windowId });
    hist.prune(new Set(tabs.map((t) => t.id)));
    await this.save();
    return { tabIds: [...hist.stack], pointer: hist.pointer };
  }
}
