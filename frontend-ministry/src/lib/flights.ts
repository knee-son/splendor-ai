import type { Card, GameState, Noble, Token } from "./splendor.ts";

export const FLIGHT_MS = 600;
export const NOBLE_DELAY_MS = 250;
export const TOKEN_STAGGER_MS = 60;

export type Flight =
  | { kind: "card"; card: Card; from: string; to: string; delay: number }
  | { kind: "back"; tier: number; from: string; to: string; delay: number }
  | { kind: "noble"; noble: Noble; from: string; to: string; delay: number }
  | { kind: "token"; token: Token; from: string; to: string; delay: number };

// Local copy: importing the runtime TOKENS from splendor.ts would pull in image assets.
const TOKEN_LIST: Token[] = [
  "diamond",
  "sapphire",
  "emerald",
  "ruby",
  "onyx",
  "gold",
];

/** Diff two consecutive views into the flights that animate the move. */
export function planFlights(
  prev: GameState,
  next: GameState,
  handIdx: number,
): Flight[] {
  const m = prev.current;
  const pp = prev.players[m];
  const np = next.players[m];
  if (!pp || !np) return [];

  const mine = m === handIdx;
  const reservedTo = mine ? "hand-reserved" : `panel:${m}`;
  const flights: Flight[] = [];

  const marketIds = new Set<number>();
  for (const [tier, row] of Object.entries(prev.market)) {
    row.forEach((c, slot) => {
      if (!c) return;
      marketIds.add(c.id);
      if (next.market[tier]?.[slot]?.id === c.id) return;
      const from = `slot:${tier}:${slot}`;
      if (np.cards.some((x) => x.id === c.id)) {
        flights.push({
          kind: "card",
          card: c,
          from,
          to: `bonus:${m}:${c.engine}`,
          delay: 0,
        });
      } else if (np.reserved.some((x) => x.id === c.id)) {
        flights.push({ kind: "card", card: c, from, to: reservedTo, delay: 0 });
      }
    });
  }

  // Hidden (blind-reserved) entries carry no id, so only entries with an id are
  // ever matched by id.
  const hasId = (c: Card) => c.id !== undefined;
  const reservedFromMarket = flights.some((f) => f.to === reservedTo);

  // Cards that arrived in np.cards from neither the old cards nor the market
  // came out of the mover's reserve (possibly a hidden entry).
  for (const c of np.cards) {
    if (pp.cards.some((x) => x.id === c.id) || marketIds.has(c.id)) continue;
    let i = pp.reserved.findIndex((x) => hasId(x) && x.id === c.id);
    if (i < 0) {
      for (let j = pp.reserved.length - 1; j >= 0 && i < 0; j--) {
        if (!hasId(pp.reserved[j])) i = j;
      }
    }
    if (i < 0) i = pp.reserved.length - 1;
    flights.push({
      kind: "card",
      card: c,
      from: mine ? `hand-reserved:${Math.max(i, 0)}` : `panel:${m}`,
      to: `bonus:${m}:${c.engine}`,
      delay: 0,
    });
  }

  // Blind reserve: the reserve grew without a market card entering it and the
  // deck of the new entry's tier shrank.
  if (np.reserved.length > pp.reserved.length && !reservedFromMarket) {
    const tier = np.reserved[np.reserved.length - 1].tier;
    if ((next.deck_counts[tier] ?? 0) < (prev.deck_counts[tier] ?? 0)) {
      flights.push({
        kind: "back",
        tier,
        from: `deck:${tier}`,
        to: reservedTo,
        delay: 0,
      });
    }
  }

  let k = 0;
  const handToken = (t: Token) => (mine ? `hand-token:${t}` : `tokens:${m}`);
  for (const t of TOKEN_LIST) {
    const d = np.tokens[t] - pp.tokens[t];
    for (let i = 0; i < Math.abs(d); i++) {
      const bank = `bank:${t}`;
      flights.push({
        kind: "token",
        token: t,
        from: d > 0 ? bank : handToken(t),
        to: d > 0 ? handToken(t) : bank,
        delay: k++ * TOKEN_STAGGER_MS,
      });
    }
  }

  for (const n of prev.nobles) {
    if (next.nobles.some((x) => x.name === n.name)) continue;
    flights.push({
      kind: "noble",
      noble: n,
      from: `noble:${n.name}`,
      to: `panel:${m}`,
      delay: NOBLE_DELAY_MS,
    });
  }

  return flights;
}
