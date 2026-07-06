import { test } from "node:test";
import assert from "node:assert/strict";
import { MruManager } from "../src/mruManager.js";

/** Minimal in-memory fake of the parts of the `chrome` API the manager uses. */
function makeFakeBrowser({ windowId = 1, tabs = [] } = {}) {
  const store = {};
  const activated = [];
  return {
    _activated: activated,
    storage: {
      session: {
        async get(key) {
          return { [key]: store[key] };
        },
        async set(obj) {
          Object.assign(store, obj);
        },
      },
    },
    windows: {
      async getLastFocused() {
        return { id: windowId };
      },
      async getAll() {
        return [{ id: windowId, tabs }];
      },
    },
    tabs: {
      async query() {
        return tabs;
      },
      async update(tabId, info) {
        activated.push(tabId);
        return { id: tabId, ...info };
      },
    },
  };
}

test("user activations build MRU order across windows", async () => {
  const browser = makeFakeBrowser();
  const m = new MruManager(browser);
  await m.onActivated({ tabId: 1, windowId: 1 });
  await m.onActivated({ tabId: 2, windowId: 1 });
  await m.onActivated({ tabId: 3, windowId: 1 });
  assert.deepEqual(m.getHistory(1).stack, [3, 2, 1]);
});

test("prev command activates the previously used tab without reshuffling", async () => {
  const tabs = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const browser = makeFakeBrowser({ windowId: 1, tabs });
  const m = new MruManager(browser);
  await m.onActivated({ tabId: 1, windowId: 1 });
  await m.onActivated({ tabId: 2, windowId: 1 });
  await m.onActivated({ tabId: 3, windowId: 1 });

  await m.onCommand("prev-tab");
  assert.deepEqual(browser._activated, [2]);
  // Simulate Chrome firing onActivated for our own navigation.
  await m.onActivated({ tabId: 2, windowId: 1 });
  assert.deepEqual(m.getHistory(1).stack, [3, 2, 1], "stack must stay stable during navigation");
  assert.equal(m.getHistory(1).pointer, 1);

  await m.onCommand("prev-tab");
  assert.deepEqual(browser._activated, [2, 1]);
});

test("prev is a no-op with fewer than two tabs", async () => {
  const tabs = [{ id: 1 }];
  const browser = makeFakeBrowser({ windowId: 1, tabs });
  const m = new MruManager(browser);
  await m.onActivated({ tabId: 1, windowId: 1 });
  await m.onCommand("prev-tab");
  assert.deepEqual(browser._activated, []);
});

test("closing a tab removes it from history", async () => {
  const browser = makeFakeBrowser();
  const m = new MruManager(browser);
  await m.onActivated({ tabId: 1, windowId: 1 });
  await m.onActivated({ tabId: 2, windowId: 1 });
  await m.onRemoved(2, { isWindowClosing: false, windowId: 1 });
  assert.deepEqual(m.getHistory(1).stack, [1]);
});

test("state persists across a fresh manager (session storage)", async () => {
  const browser = makeFakeBrowser();
  const m1 = new MruManager(browser);
  await m1.onActivated({ tabId: 1, windowId: 1 });
  await m1.onActivated({ tabId: 2, windowId: 1 });

  const m2 = new MruManager(browser);
  await m2.load();
  assert.deepEqual(m2.getHistory(1).stack, [2, 1]);
});

test("getOrderedTabIds returns MRU order pruned to live tabs", async () => {
  const tabs = [{ id: 1 }, { id: 3 }]; // tab 2 no longer exists
  const browser = makeFakeBrowser({ windowId: 1, tabs });
  const m = new MruManager(browser);
  await m.onActivated({ tabId: 1, windowId: 1 });
  await m.onActivated({ tabId: 2, windowId: 1 });
  await m.onActivated({ tabId: 3, windowId: 1 });

  const { tabIds, pointer } = await m.getOrderedTabIds(1);
  assert.deepEqual(tabIds, [3, 1], "tab 2 pruned, newest-first order kept");
  assert.equal(pointer, 0);
});
