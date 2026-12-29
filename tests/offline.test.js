import test from "node:test";
import assert from "node:assert/strict";
import { stamped } from "../tools/stamp.js";

test("sw.js is stamped with the current files (run `npm run stamp`)", async () => {
  const { source, next } = await stamped();
  assert.equal(source, next);
});
