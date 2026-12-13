# Drag a Card to Your Area: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drag a face-up market card onto your area to buy or reserve it.

**Architecture:** Browser drag and drop. Market `Card`s become draggable through
Board. PlayPage tracks the dragged card and turns the bottom hand panel into a
drop target. A pure helper decides what a drop does.

**Tech Stack:** React 19, TypeScript, Tailwind, node:test.

**Spec:** `docs/superpowers/specs/2026-12-14-drag-card-to-hand-design.md`

## Global Constraints

- Labels: "Buy or reserve", "Drop to buy", "Drop to reserve", "Can't take this card".
- Drag is only possible when `canPick`. Decks and reserved cards don't drag.

## Review Focus

- The drag ends with no drop (Escape, or released outside): the area's highlight clears.
- A drop arrives after the turn has passed (the state changed mid-drag): the outcome is recomputed from the current `legal` at drop time.
- An empty market slot (`card === null`) is never draggable.
- Clicking outside the Buy/Reserve prompt cancels it, the same way clicking outside cancels `selCard` today.
- A hidden card (`card.hidden`) is never draggable.

---

### Task 1: `dropOutcome` helper

**Files:** Create `src/lib/drop.ts` (kept apart from splendor.ts, which imports images that node:test cannot load). Test: `src/lib/drop.test.ts`.

**Interfaces:** Produces `export type DropOutcome = "choose" | "buy" | "reserve" | "none"`
and `dropOutcome(legal: ReadonlySet<string>, tier: number, slot: number): DropOutcome`.

- [ ] Write tests: both legal → `"choose"`; only `buy:1:2` → `"buy"`; only `reserve:1:2` → `"reserve"`; empty set → `"none"`; a different slot's keys → `"none"`.
- [ ] Run `npm test`: expect it to fail (no export).
- [ ] Implement.
- [ ] Run `npm test`: expect it to pass.

### Task 2: Draggable market cards

**Files:** Modify `src/components/game/Card.tsx` and `src/components/game/Board.tsx`.

**Interfaces:** Card gets `onDragStart?: () => void` and `onDragEnd?: () => void`.
When `onDragStart` is set, the card is `draggable` and sets
`dataTransfer.effectAllowed = "move"`. Board gets `onCardDragStart?(tier, slot)`
and `onCardDragEnd?()`, passed only for non-null cards.

- [ ] Implement. `npx tsc -p tsconfig.app.json --noEmit` should be clean.

### Task 3: Drop target and prompt in PlayPage

**Files:** Modify `src/pages/PlayPage.tsx`.

**Interfaces:** Consumes `dropOutcome` and the Board drag props.

- [ ] State: `drag: {tier, slot} | null` and `dropPrompt: {tier, slot, x, y} | null`.
- [ ] Hand panel: `onDragOver` calls `preventDefault` only when the outcome isn't `"none"`. `onDrop` makes the move right away for `"buy"`/`"reserve"` and sets `dropPrompt` for `"choose"`. A label overlay shows the spec's copy while dragging.
- [ ] Prompt: Buy/Reserve `OverlayButton`s placed absolutely at the drop point. Cleared by the page's click-away handler, by Escape and by `act`.
- [ ] Check in the browser: drag an unaffordable card → "Drop to reserve" → dropping reserves it.
