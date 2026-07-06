import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_POPUP_LIMIT,
  getPopupLimit,
  setPopupLimit,
  applyLimit,
} from "../src/settings.js";

/** Fake of the sync-storage slice used by settings. */
function makeFakeBrowser() {
  const store = {};
  return {
    storage: {
      sync: {
        async get(key) {
          return { [key]: store[key] };
        },
        async set(obj) {
          Object.assign(store, obj);
        },
      },
    },
  };
}

test("getPopupLimit returns the default when unset", async () => {
  const browser = makeFakeBrowser();
  assert.equal(await getPopupLimit(browser), DEFAULT_POPUP_LIMIT);
});

test("setPopupLimit persists and getPopupLimit reads it back", async () => {
  const browser = makeFakeBrowser();
  await setPopupLimit(browser, 10);
  assert.equal(await getPopupLimit(browser), 10);
});

test("0 (show all) is a valid stored limit", async () => {
  const browser = makeFakeBrowser();
  await setPopupLimit(browser, 0);
  assert.equal(await getPopupLimit(browser), 0);
});

test("invalid limits fall back to the default", async () => {
  const browser = makeFakeBrowser();
  await setPopupLimit(browser, -3);
  assert.equal(await getPopupLimit(browser), DEFAULT_POPUP_LIMIT);
});

test("applyLimit truncates to the limit, 0 means all", () => {
  const items = [1, 2, 3, 4, 5];
  assert.deepEqual(applyLimit(items, 3), [1, 2, 3]);
  assert.deepEqual(applyLimit(items, 0), [1, 2, 3, 4, 5]);
  assert.deepEqual(applyLimit(items, 10), [1, 2, 3, 4, 5]);
});
