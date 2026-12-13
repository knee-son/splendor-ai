# Drag a market card to your area: design

## Why

On your turn you can already click a market card to get Buy / Reserve
buttons. Dragging the card down onto your own area (tokens and reserved
cards at the bottom of the play page) is a quicker, more physical way to
make the same choice. Clicking stays as it is.

## Behaviour

- Face-up market cards and non-empty deck piles can be dragged, only while
  you can act (`canPick`: your turn, play phase, not busy). Your reserved
  cards can't be dragged.
- Dragging a deck pile is a blind reserve: the whole area says "Drop to
  reserve blind", or "Can't reserve" in red when `reserve_deck:t` isn't legal.
- While you drag, your area lights up as drop zones:
  - you can buy it: the area splits in two, with **Buy** on the left half and
    **Reserve** on the right. If reserving isn't allowed (you already hold
    three), the right half is red and says "Can't reserve", and it won't take
    the drop.
  - you can only reserve it: the whole area says "Drop to reserve".
  - neither: the whole area says "Can't take this card" in red and won't take
    the drop, so the card goes back to the market.
- The zone under the cursor is highlighted. Dropping on a zone makes that move
  straight away, with no extra confirmation.
- Whether a move is legal comes from the server's existing `legal` set
  (`buy:t:s`, `reserve:t:s`, `reserve_deck:t`). No new game rules.

## Approaches

1. **Browser drag and drop** (chosen): the same thing the seat picker uses.
   Small change, and the browser provides the drag image. The catch is that
   it doesn't work with touch; clicking still does.
2. Pointer events with a custom drag image: works on touch too, but it's
   more code (hit-testing, our own drag image, scroll handling), so we left
   it out for now.

## Builder's calls

- A pure helper `dropOutcome(legal, tier, slot)` in `lib/drop.ts`
  returns `"choose" | "buy" | "reserve" | "none"` and is unit-tested.
- Starting a drag clears any card selected by clicking and any gems you've
  picked.
