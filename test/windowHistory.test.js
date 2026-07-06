import { test } from "node:test";
import assert from "node:assert/strict";
import { WindowHistory } from "../src/windowHistory.js";

test("touch moves tab to front and resets pointer", () => {
  const h = new WindowHistory();
  h.touch(1);
  h.touch(2);
  h.touch(3);
  assert.deepEqual(h.stack, [3, 2, 1]);
  assert.equal(h.pointer, 0);
  assert.equal(h.currentTabId, 3);
});

test("touching an existing tab de-duplicates it", () => {
  const h = new WindowHistory();
  h.touch(1);
  h.touch(2);
  h.touch(1);
  assert.deepEqual(h.stack, [1, 2]);
});

test("stepPrev walks toward older tabs, stepNext walks back", () => {
  const h = new WindowHistory();
  h.touch(1);
  h.touch(2);
  h.touch(3); // stack [3,2,1], pointer 0

  assert.equal(h.stepPrev(), 2);
  assert.equal(h.stepPrev(), 1);
  assert.equal(h.stepPrev(), null); // at oldest
  assert.equal(h.pointer, 2);

  assert.equal(h.stepNext(), 2);
  assert.equal(h.stepNext(), 3);
  assert.equal(h.stepNext(), null); // at newest
  assert.equal(h.pointer, 0);
});

test("stepping does not reshuffle the stack", () => {
  const h = new WindowHistory();
  h.touch(1);
  h.touch(2);
  h.touch(3);
  h.stepPrev();
  h.stepPrev();
  assert.deepEqual(h.stack, [3, 2, 1]);
});

test("a genuine touch after stepping resets order and pointer", () => {
  const h = new WindowHistory();
  h.touch(1);
  h.touch(2);
  h.touch(3);
  h.stepPrev(); // pointer at tab 2
  h.touch(1); // user clicked tab 1
  assert.deepEqual(h.stack, [1, 3, 2]);
  assert.equal(h.pointer, 0);
});

test("remove drops a tab and keeps pointer consistent", () => {
  const h = new WindowHistory([3, 2, 1], 2); // pointing at oldest (1)
  h.remove(2); // remove a tab above the pointer
  assert.deepEqual(h.stack, [3, 1]);
  assert.equal(h.pointer, 1); // still pointing at tab 1
});

test("removing the current tab clamps the pointer", () => {
  const h = new WindowHistory([3, 2, 1], 2);
  h.remove(1);
  assert.deepEqual(h.stack, [3, 2]);
  assert.equal(h.pointer, 1);
});

test("prune drops unknown ids and clamps pointer", () => {
  const h = new WindowHistory([3, 2, 1], 2);
  h.prune(new Set([3]));
  assert.deepEqual(h.stack, [3]);
  assert.equal(h.pointer, 0);
});

test("serialization round-trips", () => {
  const h = new WindowHistory([3, 2, 1], 1);
  const restored = WindowHistory.fromJSON(JSON.parse(JSON.stringify(h.toJSON())));
  assert.deepEqual(restored.stack, [3, 2, 1]);
  assert.equal(restored.pointer, 1);
});
