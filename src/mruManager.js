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

  /** Execute a "prev-tab" / "next-tab" command against the last-focused window. */
  async onCommand(command) {
    await this.load();
    const win = await this.browser.windows.getLastFocused({});
    const windowId = win.id;
    const hist = this.getHistory(windowId);

    const tabs = await this.browser.tabs.query({ windowId });
    hist.prune(new Set(tabs.map((t) => t.id)));
    if (hist.size < 2) return;

    let targetTabId = null;
    if (command === "prev-tab") targetTabId = hist.stepPrev();
    else if (command === "next-tab") targetTabId = hist.stepNext();
    if (targetTabId == null) return;

    this.expected = { windowId, tabId: targetTabId };
    await this.save();
    try {
      await this.browser.tabs.update(targetTabId, { active: true });
    } catch (e) {
      // Target vanished between prune and update; drop it and stay put.
      this.expected = null;
      hist.remove(targetTabId);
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
