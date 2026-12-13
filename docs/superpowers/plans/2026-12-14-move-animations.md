# Move Animations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Animate every move on the play table. Cards, nobles and gems fly between market, deck, treasury and players, and counts update when the pieces land.

**Architecture:** A pure `planFlights(prev, next, handIdx)` diff produces a list of flights between `data-fly` keyed elements. A `FlightLayer` overlay flies copies with the Web Animations API, and `PlayPage.applyView` awaits the flights before committing the new view. That gives "counts change on landing" and bot pacing for free. Refills deal in from the deck through a small mount animation in `Board`.

**Tech Stack:** React 19, TypeScript, Tailwind 4, Vite. Tests run on Node 24's built-in runner with native type stripping (`node --test`), so there's no new dependency.

**Spec:** `docs/superpowers/specs/2026-12-14-move-animations-design.md`

## Global Constraints
- No new runtime or dev dependency.
- Flight duration `FLIGHT_MS = 600`; noble flights start `NOBLE_DELAY_MS = 250` after the card; consecutive token flights are staggered `TOKEN_STAGGER_MS = 60`.
- `prefers-reduced-motion: reduce` → no flights and no deal-in; state commits instantly.
- `src/lib/flights.ts` uses only `import type` from `./splendor.ts`, so Node can run its tests without Vite asset imports.
- No commits unless the user asks.

## Review Focus
- A flight whose `from` or `to` element isn't in the DOM is skipped. It must never hang the move (tested in Task 3 via `run` resolving).
- A background tab throttles animations. `run()` still resolves within `FLIGHT_MS + max delay + 200` via a timer, so bots don't stall (Task 3).
- Rematch or New table mid-flight: the stale `applyView` must not commit the old game's view (Task 4, game-id guard).
- Rematch / first view (no previous state, or a different game id): no flights, instant commit (Task 1 test + Task 4).
- Pass-and-play with two humans: the hand shown before commit is the mover's, so the mover's pieces go to the hand (Task 1 test with `handIdx === mover`).

---

### Task 1: Pure move diff — `planFlights`

**Files:**
- Create: `frontend-ministry/src/lib/flights.ts`
- Test: `frontend-ministry/src/lib/flights.test.ts`
- Modify: `frontend-ministry/package.json` (add `"test": "node --test src/**/*.test.ts"`)

**Interfaces:**
- Produces:
  ```ts
  export const FLIGHT_MS = 600, NOBLE_DELAY_MS = 250, TOKEN_STAGGER_MS = 60;
  export type Flight =
    | { kind: "card"; card: Card; from: string; to: string; delay: number }
    | { kind: "back"; tier: number; from: string; to: string; delay: number }
    | { kind: "noble"; noble: Noble; from: string; to: string; delay: number }
    | { kind: "token"; token: Token; from: string; to: string; delay: number };
  export function planFlights(prev: GameState, next: GameState, handIdx: number): Flight[];
  ```
- Fly keys (Task 2 puts them on elements):
  `slot:{tier}:{slot}`, `deck:{tier}`, `noble:{name}`, `bank:{token}`,
  `bonus:{p}:{gem}`, `tokens:{p}`, `panel:{p}`,
  `hand-token:{token}`, `hand-reserved`, `hand-reserved:{i}`.

Rules (mover `m = prev.current`; "to the player" means the hand keys when `m === handIdx`, otherwise the panel keys):
- Market card at `slot:t:s` whose id isn't at that slot in `next`:
  - it's in `next.players[m].cards` → `card` flies to `bonus:m:{engine}`;
  - it's in `next.players[m].reserved` → `card` flies to `hand-reserved` or `panel:m`.
- Card in `prev.players[m].reserved[i]` that's now in `next.players[m].cards` → `card` flies from `hand-reserved:i` (or `panel:m`) to `bonus:m:{engine}`.
- A new reserved card whose id wasn't in `prev.market` → `back` flies from `deck:{card.tier}` to `hand-reserved` or `panel:m`.
- Token delta `d` for mover `m`: `d > 0` means `d` flights from `bank:t` to `hand-token:t` or `tokens:m`; `d < 0` means `|d|` flights the other way. Each flight's delay is `k * TOKEN_STAGGER_MS` across all token flights.
- Noble in `prev.nobles` missing from `next.nobles` → `noble` flies from `noble:{name}` to `panel:m` with delay `NOBLE_DELAY_MS`.

- [ ] **Step 1: Write failing tests** in `flights.test.ts` (`node:test` + `node:assert/strict`), with a small `state()` builder:
  - `buy from market by bot` → includes `{kind:"card", from:"slot:1:2", to:"bonus:1:ruby"}`, plus one `token` flight `tokens:1 → bank:ruby` per spent ruby.
  - `reserve from market by hand player` → card flies `slot:2:0 → hand-reserved`, and the gold token flies `bank:gold → hand-token:gold`.
  - `blind reserve by bot` → a `back` flight `deck:3 → panel:1`, and no `card` flight.
  - `buy reserved by hand player` → `hand-reserved:1 → bonus:0:onyx`.
  - `take3 by hand player` → 3 token flights with delays `[0, 60, 120]`.
  - `discard` → `hand-token:emerald → bank:emerald`.
  - `noble visit` → a noble flight `noble:joan → panel:0` with delay 250.
  - `no change` → `[]`.
- [ ] **Step 2:** Run `npm test` in `frontend-ministry`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement `planFlights` in `src/lib/flights.ts`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass. Then run `npx tsc -b` and expect no errors.

### Task 2: Fly keys on the table + bonus pop

**Files:**
- Modify: `src/components/game/Board.tsx` (slot wrapper `data-fly="slot:{tier}:{slot}"`, deck wrapper `deck:{tier}`, noble wrapper `noble:{name}`)
- Modify: `src/components/game/PlayerPanel.tsx` (new prop `index: number`; root `panel:{index}`, each `BonusStack` wrapper `bonus:{index}:{gem}`, token row `tokens:{index}`; inner BonusStack div gets `key={n}` + `animate-pop` so it pops when the count changes)
- Modify: `src/pages/PlayPage.tsx` (pass `index={i}`; bank buttons `bank:{t}`; hand token buttons `hand-token:{t}`; reserved row container `hand-reserved`, each reserved card wrapper `hand-reserved:{i}`)

- [ ] **Step 1:** Add the attributes as listed.
- [ ] **Step 2:** Run `npx tsc -b`, then in the preview run `document.querySelectorAll('[data-fly]').length` on a 3-player table. Expected: ≥ 12 + 3 + 4 + 6 + 3·7 + 6 + 1.

### Task 3: `FlightLayer` and `useFlights`

**Files:**
- Create: `src/components/game/FlightLayer.tsx`

**Interfaces:**
- Consumes: `Flight`, `FLIGHT_MS` from Task 1; `Card`, `CardBack`, `Noble`, `Token` components.
- Produces:
  ```ts
  export function useFlights(): {
    layer: React.ReactNode;                  // render once in PlayPage
    run(flights: Flight[]): Promise<void>;   // resolves after all land
  };
  ```

Behaviour of `run`:
- Resolves immediately for `[]` or under reduced motion.
- Measures `from`/`to` rects via `document.querySelector('[data-fly="…"]')` and drops flights missing either end.
- Hides each `from` element (`visibility: hidden`) except `bank:*` and `deck:*`. Those sources stay visible, since only one copy leaves them.
- Renders copies in a `fixed inset-0 pointer-events-none z-40` layer. Each copy is absolutely positioned at the `from` rect and sized to it (tokens: 32px). It animates with `el.animate` to the centre of `to`, through a lifted midpoint (arc), and scales to fit the target ("card" ends at about 0.35 scale with opacity fading in the last 20%). Easing `cubic-bezier(0.3, 0, 0.2, 1)`, duration `FLIGHT_MS`, with the flight's own delay.
- Resolves when all animations finish, or after a `FLIGHT_MS + maxDelay + 200` timeout, whichever comes first. It returns a `restore()` that unhides the sources, which the caller runs after committing. (Signature: `run(flights): Promise<() => void>`. Use this in Task 4.)

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Run `npx tsc -b && npm run lint`. Expected: clean.

### Task 4: Route every view through `applyView`

**Files:**
- Modify: `src/pages/PlayPage.tsx`

**Interfaces:**
- Consumes: `planFlights` (Task 1), `useFlights` (Task 3).

- [ ] **Step 1:** Add `const { layer, run } = useFlights()` and render `{layer}`. Add `viewRef` (the latest committed view) and `gameRef` (the current game id, set in `start`).
- [ ] **Step 2:** Add `applyView(next: GameView): Promise<void>`. If there's no previous view, or the id differs → `setView(next)`. Otherwise `restore = await run(planFlights(prev.state, next.state, meIdx))`. If `gameRef.current !== next.id`, call `restore()` and stop. Otherwise `flushSync(() => setView(next))`, then `restore()`.
- [ ] **Step 3:** In the bot effect and in `act`, replace `setView(await api.x(...))` with `await applyView(await api.x(...))`. `busy` stays true until it returns, so the next bot timer starts after the landing.
- [ ] **Step 4:** Verify in the preview on a Grandmaster + Merchant table: a bot buy shows the card flying to its bonus and the bank counts changing on landing; your take-3 flies three gems to the hand; Rematch mid-flight shows a fresh table with no stray copies. Check the console for errors.

### Task 5: Refill deals from the deck

**Files:**
- Modify: `src/components/game/Board.tsx`

- [ ] **Step 1:** Replace `animate-deal` on market slot wrappers with a `DealIn` wrapper. On mount (`useLayoutEffect`), it measures `[data-fly="deck:{tier}"]` relative to itself and runs `el.animate([{transform: translate(dx,dy) rotateY(90deg) scale(.9), opacity:.6}, {transform:none, opacity:1}], {duration: 450, easing: "cubic-bezier(0.2,0.8,0.2,1)", delay: slot*60})`. Skip it under reduced motion. Empty slots don't animate.
- [ ] **Step 2:** Verify in the preview: after a buy, the replacement card slides out of its tier's deck once the bought card lands, and the first deal of a new game cascades from the decks.
