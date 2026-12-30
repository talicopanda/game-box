import test from "node:test";
import assert from "node:assert/strict";

test("picker: the highlight moves one card at a time, turns at the ends, and lands on the pick", async () => {
  globalThis.document ??= { documentElement: {} };
  globalThis.addEventListener ??= () => {};
  const { hops } = await import("../app/ui/move.js");
  for (const count of [1, 2, 3, 7, 50]) for (let from = 0; from < count; from++) for (let to = 0; to < count; to++) {
    const path = hops(from, to, count);
    assert.equal(path.at(-1), to);
    if (count === 1) continue;
    assert.equal(path[0], from);
    assert.ok(path.length > 8 && path.length <= 9 + 2 * count);
    path.forEach((at, i) => { assert.ok(at >= 0 && at < count); if (i) assert.equal(Math.abs(at - path[i - 1]), 1); });
  }
});
