/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { dropOutcome } from "./drop.ts";

test("both buy and reserve legal: let the player choose", () => {
  assert.equal(
    dropOutcome(new Set(["buy:1:2", "reserve:1:2"]), 1, 2),
    "choose",
  );
});

test("only buy legal: buy", () => {
  assert.equal(dropOutcome(new Set(["buy:1:2"]), 1, 2), "buy");
});

test("only reserve legal: reserve", () => {
  assert.equal(dropOutcome(new Set(["reserve:1:2"]), 1, 2), "reserve");
});

test("nothing legal: none", () => {
  assert.equal(dropOutcome(new Set(), 1, 2), "none");
});

test("another slot's moves don't count", () => {
  assert.equal(dropOutcome(new Set(["buy:1:3", "reserve:2:2"]), 1, 2), "none");
});

test("deck pile: reserve blind when allowed", () => {
  assert.equal(dropOutcome(new Set(["reserve_deck:2"]), 2, null), "reserve");
});

test("deck pile: none when blind reserve isn't allowed", () => {
  assert.equal(
    dropOutcome(new Set(["reserve_deck:3", "reserve:2:0"]), 2, null),
    "none",
  );
});
