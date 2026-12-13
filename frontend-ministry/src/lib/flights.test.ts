/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { planFlights } from "./flights.ts";
import type { Card, GameState, Gem, Player, Token } from "./splendor.ts";

const zeroGems = (): Record<Gem, number> => ({
  diamond: 0,
  sapphire: 0,
  emerald: 0,
  ruby: 0,
  onyx: 0,
});
const zeroTokens = (): Record<Token, number> => ({ ...zeroGems(), gold: 0 });

function card(id: number, tier: number, engine: Gem, hidden = false): Card {
  return {
    id,
    tier,
    engine,
    prestige: 0,
    cost: zeroGems(),
    ...(hidden ? { hidden } : {}),
  };
}

/** What the backend sends for another player's blind-reserved card: no id. */
const hiddenCard = (tier: number): Card =>
  ({ tier, hidden: true }) as unknown as Card;

function player(over: Partial<Player> = {}): Player {
  return {
    tokens: zeroTokens(),
    bonuses: zeroGems(),
    cards: [],
    reserved: [],
    nobles: [],
    points: 0,
    ...over,
  };
}

function state(over: Partial<GameState> = {}): GameState {
  return {
    num_players: 2,
    bank: {
      ...zeroTokens(),
      diamond: 4,
      sapphire: 4,
      emerald: 4,
      ruby: 4,
      onyx: 4,
      gold: 5,
    },
    market: {
      "1": [card(1, 1, "diamond"), card(2, 1, "sapphire"), card(3, 1, "ruby")],
      "2": [card(21, 2, "emerald"), card(22, 2, "onyx")],
      "3": [card(31, 3, "ruby")],
    },
    deck_counts: { "1": 10, "2": 10, "3": 10 },
    nobles: [
      { name: "joan", prestige: 3, cost: zeroGems() },
      { name: "hugo", prestige: 3, cost: zeroGems() },
    ],
    players: [player(), player()],
    current: 0,
    turn: 0,
    round: 0,
    phase: "play",
    final_round: false,
    winners: [],
    ...over,
  };
}

const withPlayer = (s: GameState, i: number, p: Player): GameState => ({
  ...s,
  players: s.players.map((q, j) => (j === i ? p : q)),
});

test("buy from market by bot", () => {
  const spent = { ...zeroTokens(), ruby: 2 };
  const prev = withPlayer(state({ current: 1 }), 1, player({ tokens: spent }));
  const bought = prev.market["1"][2]!;
  const next = withPlayer(
    {
      ...prev,
      market: {
        ...prev.market,
        "1": [prev.market["1"][0], prev.market["1"][1], card(99, 1, "onyx")],
      },
    },
    1,
    player({ cards: [bought] }),
  );
  const f = planFlights(prev, next, 0);
  assert.deepEqual(
    f.filter((x) => x.kind === "card"),
    [
      {
        kind: "card",
        card: bought,
        from: "slot:1:2",
        to: "bonus:1:ruby",
        delay: 0,
      },
    ],
  );
  const tokens = f.filter((x) => x.kind === "token");
  assert.equal(tokens.length, 2);
  for (const t of tokens) {
    assert.equal(t.from, "tokens:1");
    assert.equal(t.to, "bank:ruby");
  }
});

test("reserve from market by hand player", () => {
  const prev = state();
  const c = prev.market["2"][0]!;
  const next = withPlayer(
    {
      ...prev,
      market: {
        ...prev.market,
        "2": [card(98, 2, "onyx"), prev.market["2"][1]],
      },
    },
    0,
    player({ reserved: [c], tokens: { ...zeroTokens(), gold: 1 } }),
  );
  const f = planFlights(prev, next, 0);
  assert.deepEqual(f, [
    { kind: "card", card: c, from: "slot:2:0", to: "hand-reserved", delay: 0 },
    {
      kind: "token",
      token: "gold",
      from: "bank:gold",
      to: "hand-token:gold",
      delay: 0,
    },
  ]);
});

test("blind reserve by bot", () => {
  const prev = state({ current: 1 });
  const next = withPlayer(
    { ...prev, deck_counts: { ...prev.deck_counts, "3": 9 } },
    1,
    player({ reserved: [hiddenCard(3)], tokens: { ...zeroTokens(), gold: 1 } }),
  );
  const f = planFlights(prev, next, 0);
  assert.ok(
    f.some(
      (x) =>
        x.kind === "back" &&
        x.tier === 3 &&
        x.from === "deck:3" &&
        x.to === "panel:1",
    ),
  );
  assert.ok(!f.some((x) => x.kind === "card"));
});

test("buy reserved by hand player", () => {
  const a = card(50, 1, "ruby");
  const b = card(51, 2, "onyx");
  const prev = withPlayer(state(), 0, player({ reserved: [a, b] }));
  const next = withPlayer(prev, 0, player({ reserved: [a], cards: [b] }));
  const f = planFlights(prev, next, 0);
  assert.deepEqual(f, [
    {
      kind: "card",
      card: b,
      from: "hand-reserved:1",
      to: "bonus:0:onyx",
      delay: 0,
    },
  ]);
});

test("take3 by hand player", () => {
  const prev = state();
  const got = { ...zeroTokens(), diamond: 1, sapphire: 1, ruby: 1 };
  const next = withPlayer(prev, 0, player({ tokens: got }));
  const f = planFlights(prev, next, 0);
  assert.equal(f.length, 3);
  assert.deepEqual(
    f.map((x) => x.delay),
    [0, 60, 120],
  );
  assert.ok(
    f.every((x) => x.kind === "token" && x.to === `hand-token:${x.token}`),
  );
});

test("discard", () => {
  const prev = withPlayer(
    state(),
    0,
    player({ tokens: { ...zeroTokens(), emerald: 1 } }),
  );
  const next = withPlayer(prev, 0, player());
  assert.deepEqual(planFlights(prev, next, 0), [
    {
      kind: "token",
      token: "emerald",
      from: "hand-token:emerald",
      to: "bank:emerald",
      delay: 0,
    },
  ]);
});

test("noble visit", () => {
  const prev = state();
  const next = withPlayer(
    { ...prev, nobles: [prev.nobles[1]] },
    0,
    player({ nobles: [prev.nobles[0]] }),
  );
  assert.deepEqual(planFlights(prev, next, 0), [
    {
      kind: "noble",
      noble: prev.nobles[0],
      from: "noble:joan",
      to: "panel:0",
      delay: 250,
    },
  ]);
});

test("pass-and-play: mover pieces go to the hand when handIdx is the mover", () => {
  const prev = state({ current: 1 });
  const next = withPlayer(
    prev,
    1,
    player({ tokens: { ...zeroTokens(), onyx: 1 } }),
  );
  const f = planFlights(prev, next, 1);
  assert.deepEqual(
    f.map((x) => x.to),
    ["hand-token:onyx"],
  );
});

test("pass-and-play: visible-to-hidden flip of own reserved card emits nothing", () => {
  const prev = withPlayer(
    state(),
    0,
    player({ reserved: [card(50, 2, "ruby")] }),
  );
  const next = withPlayer(prev, 0, player({ reserved: [hiddenCard(2)] }));
  assert.deepEqual(planFlights(prev, next, 0), []);
});

test("bot already holding a hidden card blind-reserves again", () => {
  const prev = withPlayer(
    state({ current: 1 }),
    1,
    player({ reserved: [hiddenCard(3)] }),
  );
  const next = withPlayer(
    { ...prev, deck_counts: { ...prev.deck_counts, "2": 9 } },
    1,
    player({ reserved: [hiddenCard(3), hiddenCard(2)] }),
  );
  assert.deepEqual(planFlights(prev, next, 0), [
    { kind: "back", tier: 2, from: "deck:2", to: "panel:1", delay: 0 },
  ]);
});

test("bot buys its hidden reserved card", () => {
  const bought = card(60, 1, "ruby");
  const prev = withPlayer(
    state({ current: 1 }),
    1,
    player({ reserved: [hiddenCard(1)] }),
  );
  const next = withPlayer(prev, 1, player({ cards: [bought] }));
  assert.deepEqual(planFlights(prev, next, 0), [
    {
      kind: "card",
      card: bought,
      from: "panel:1",
      to: "bonus:1:ruby",
      delay: 0,
    },
  ]);
});

test("buy that triggers a noble visit", () => {
  const prev = state();
  const bought = prev.market["1"][0]!;
  const next = withPlayer(
    {
      ...prev,
      nobles: [prev.nobles[1]],
      market: {
        ...prev.market,
        "1": [card(99, 1, "onyx"), prev.market["1"][1], prev.market["1"][2]],
      },
    },
    0,
    player({ cards: [bought], nobles: [prev.nobles[0]] }),
  );
  const f = planFlights(prev, next, 0);
  assert.deepEqual(
    f.map((x) => [x.kind, x.delay]),
    [
      ["card", 0],
      ["noble", 250],
    ],
  );
});

test("no change", () => {
  const s = state();
  assert.deepEqual(planFlights(s, structuredClone(s), 0), []);
});
