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

test("preview keeps the current tab active until committed, without reshuffling history", async () => {
  const tabs = [{ id: 1 }, { id: 2, title: "Second" }, { id: 3, active: true }];
  const browser = makeFakeBrowser({ tabs });
  const manager = new MruManager(browser);
  for (const { id } of tabs) await manager.onActivated({ tabId: id, windowId: 1 });

  await manager.onCommand("prev-tab", (tabId, items, start, offset) => {
    assert.equal(tabId, 3);
    assert.equal(items[start + offset].title, "Second");
    return true;
  });
  assert.deepEqual(browser._activated, []);
  assert.equal(manager.getHistory(1).pointer, 0);

  await manager.confirmPreview(1, 3, 2);
  await manager.onActivated({ tabId: 2, windowId: 1 });
  assert.deepEqual(browser._activated, [2]);
  assert.deepEqual(manager.getHistory(1).stack, [3, 2, 1]);
  assert.equal(manager.getHistory(1).pointer, 1);
});

test("preview confirmation ignores an inactive source or a closed target", async () => {
  const tabs = [{ id: 1, active: true }, { id: 2 }];
  const browser = makeFakeBrowser({ tabs });
  const manager = new MruManager(browser);
  await manager.onActivated({ tabId: 2, windowId: 1 });
  await manager.onActivated({ tabId: 1, windowId: 1 });

  await manager.confirmPreview(1, 2, 1);
  tabs.pop();
  await manager.confirmPreview(1, 1, 2);
  assert.deepEqual(browser._activated, []);
});

test("next offers a preview at the newest entry, even without earlier history", async () => {
  const tabs = [{ id: 2, active: true, title: "Current" }];
  const browser = makeFakeBrowser({ tabs });
  const manager = new MruManager(browser);
  const previews = [];
  const preview = (tabId, items, start, offset) => {
    previews.push({ tabId, ids: items.map((item) => item.id), start, offset });
    return true;
  };

  await manager.onCommand("next-tab", preview);
  tabs.push({ id: 1 });
  await manager.onActivated({ tabId: 1, windowId: 1 });
  await manager.onActivated({ tabId: 2, windowId: 1 });
  await manager.onCommand("next-tab", preview);

  assert.deepEqual(previews, [
    { tabId: 2, ids: [2], start: 0, offset: -1 },
    { tabId: 2, ids: [2, 1], start: 0, offset: -1 },
  ]);
  assert.deepEqual(browser._activated, []);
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
