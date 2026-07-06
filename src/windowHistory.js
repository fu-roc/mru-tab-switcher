/**
 * Pure, browser-agnostic MRU (most-recently-used) tab history for a single window.
 *
 * The stack is ordered newest-first: `stack[0]` is the most recently used tab.
 * `pointer` marks the current position while walking the history with prev/next;
 * it is NOT reset by stepping, only by `touch()` (a genuine user tab switch).
 *
 * This class contains no Chrome API calls so it can be unit-tested in isolation.
 */
export class WindowHistory {
  constructor(stack = [], pointer = 0) {
    this.stack = stack;
    this.pointer = pointer;
  }

  /** Number of tabs currently tracked. */
  get size() {
    return this.stack.length;
  }

  /** The tab id at the current pointer, or undefined when empty. */
  get currentTabId() {
    return this.stack[this.pointer];
  }

  /**
   * Record a genuine (user-initiated) activation: move the tab to the front
   * and reset the pointer to the top of the history.
   */
  touch(tabId) {
    const existing = this.stack.indexOf(tabId);
    if (existing !== -1) this.stack.splice(existing, 1);
    this.stack.unshift(tabId);
    this.pointer = 0;
  }

  /**
   * Move one step toward older tabs (history "back").
   * @returns {number|null} the tab id to activate, or null if already at the oldest.
   */
  stepPrev() {
    if (this.pointer >= this.stack.length - 1) return null;
    this.pointer++;
    return this.stack[this.pointer];
  }

  /**
   * Move one step toward newer tabs (history "forward").
   * @returns {number|null} the tab id to activate, or null if already at the newest.
   */
  stepNext() {
    if (this.pointer <= 0) return null;
    this.pointer--;
    return this.stack[this.pointer];
  }

  /** Remove a tab from the history, keeping the pointer pointing at the same logical entry. */
  remove(tabId) {
    const i = this.stack.indexOf(tabId);
    if (i === -1) return;
    this.stack.splice(i, 1);
    if (this.pointer > i) this.pointer--;
    this.clampPointer();
  }

  /** Drop any tab ids not present in `validIds` (e.g. tabs that vanished while idle). */
  prune(validIds) {
    const valid = validIds instanceof Set ? validIds : new Set(validIds);
    this.stack = this.stack.filter((id) => valid.has(id));
    this.clampPointer();
  }

  clampPointer() {
    if (this.pointer >= this.stack.length) {
      this.pointer = Math.max(0, this.stack.length - 1);
    }
  }

  toJSON() {
    return { stack: this.stack, pointer: this.pointer };
  }

  static fromJSON(data) {
    if (!data) return new WindowHistory();
    return new WindowHistory(Array.isArray(data.stack) ? [...data.stack] : [], data.pointer || 0);
  }
}
