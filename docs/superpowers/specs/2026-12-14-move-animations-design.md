# Move animations on the play table — design

## Intent
Every move on the play page currently snaps into place. Cards vanish from the
market, counts change, and a new card fades in. Bot turns are easy to miss. The
goal is to make every move readable: you can *see* what left where, and where it
went.

## Goals
- Buy: the card flies from its slot (or your Reserved hand) to the buyer's
  matching bonus counter, shrinking as it goes. The spent gems fly back to the
  treasury.
- Reserve: the card flies to your Reserved area, or to a bot's panel. A blind
  reserve flies face-down from the deck.
- Refill: the replacement card slides off that tier's deck into the empty slot.
- Noble: the noble flies from the nobles row to the player, just after the card.
- Gems: taken gems fly from the treasury to the player, and discarded or spent
  gems fly back.
- Counts (bonuses, tokens, points, bank) change when things land, not before.
- Bots wait for the previous move's animation, so a bot-only table is
  watchable.

## Non-goals / anti-goals
- No new animation library and no backend change.
- Your own move should not feel laggy: its animation starts as soon as the
  server answers.
- Reduced-motion users get today's behaviour (instant).
- The landing-page, gallery and arena are untouched.

## Approaches
1. **Flight layer before commit (chosen).** When a new game view arrives, keep
   showing the old one. Work out what moved by comparing the old and new state,
   then fly copies of the pieces on a fixed overlay between elements measured in
   the current DOM (Web Animations API). Commit the new view when they land, then
   deal the refill from the deck. Counts update on landing for free, and bot
   pacing follows because the bot loop keys off the committed view.
2. **FLIP after commit.** Commit at once and animate from the remembered
   positions. Simpler timing, but counts jump before the pieces arrive, and the
   departing card no longer exists in the DOM.
3. **View Transitions API / motion library.** These fit shared-element moves
   (card to card), but most of our destinations are not cards (bonus stacks,
   panels). The library would also add a dependency.

## How it works
- Elements that pieces fly from or to carry `data-fly` keys: market slot, deck,
  noble, bank token, each player's panel, bonus stack and token row, plus the
  hand's tokens and Reserved area.
- `planFlights(prev, next, meIdx)` is a pure function that returns a list of
  flights (`card` | `back` | `noble` | `token`, from-key, to-key, delay).
  The mover is `prev.current`. Pieces for the human shown in the hand go to the
  hand; everyone else's go to their panel.
- A `FlightLayer` component plus a `useFlights()` hook. `run(flights)` renders
  the clones on the overlay, hides the source elements while they fly, and
  resolves when everything has landed (~0.6s, staggered).
- `PlayPage` routes every new view through `applyView(next)`, which runs the
  flights and then calls `setView`. `busy` stays true until it finishes.
- Refill: the newly mounted market card animates from the deck's position
  (measured offset), replacing the generic `animate-deal` for slots.

## Left to the builder
Exact easing, arc height and stagger. Whether the clone fades or shrinks into
small targets.
