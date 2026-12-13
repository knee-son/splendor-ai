import { GEMS, TIERS, type GameState, type Player } from "@/lib/splendor";
import Card, { CardBack } from "./Card";
import Noble from "./Noble";

interface Props {
  state: GameState;
  legal?: Set<string>;
  hintKey?: string | null;
  selected?: string | null;
  focusPlayer?: Player;
  onCardClick?: (tier: number, slot: number) => void;
  onDeckClick?: (tier: number) => void;
  cardOverlay?: (tier: number, slot: number) => React.ReactNode;
  deckOverlay?: (tier: number) => React.ReactNode;
}

function nobleProgress(
  player: Player | undefined,
  cost: Record<string, number>,
) {
  if (!player) return 0;
  const need = Object.values(cost).reduce((a, b) => a + b, 0);
  const have = GEMS.reduce(
    (a, g) => a + Math.min(player.bonuses[g], cost[g]),
    0,
  );
  return need ? have / need : 0;
}

/** Nobles row + the three tiers of the market. */
export default function Board({
  state,
  legal,
  hintKey,
  selected,
  focusPlayer,
  onCardClick,
  onDeckClick,
  cardOverlay,
  deckOverlay,
}: Props) {
  const hintMatches = (tier: number, slot: number) =>
    !!hintKey &&
    (hintKey === `buy:${tier}:${slot}` ||
      hintKey === `reserve:${tier}:${slot}`);

  return (
    <div className="flex flex-col items-center gap-[calc(var(--card-h)*0.08)]">
      <div className="flex gap-3">
        {state.nobles.map((n) => (
          <div
            key={n.name}
            data-fly={`noble:${n.name}`}
            className="animate-deal"
          >
            <Noble noble={n} near={nobleProgress(focusPlayer, n.cost)} />
          </div>
        ))}
      </div>
      {TIERS.map((tier) => (
        <div key={tier} className="flex items-center gap-3">
          <div className="relative" data-fly={`deck:${tier}`}>
            <CardBack
              tier={tier}
              count={state.deck_counts[tier]}
              hint={hintKey === `reserve_deck:${tier}`}
              onClick={
                onDeckClick && state.deck_counts[tier]
                  ? () => onDeckClick(tier)
                  : undefined
              }
              className={state.deck_counts[tier] ? "" : "opacity-20"}
            />
            {deckOverlay?.(tier)}
          </div>
          <div className="mx-1 h-[70%] w-px bg-gold-500/20" />
          {state.market[tier].map((card, slot) => (
            <div
              key={card ? card.id : `empty-${tier}-${slot}`}
              data-fly={`slot:${tier}:${slot}`}
              className="animate-deal relative"
            >
              <Card
                card={card}
                affordable={legal?.has(`buy:${tier}:${slot}`)}
                hint={hintMatches(tier, slot)}
                selected={selected === `${tier}:${slot}`}
                onClick={
                  card && onCardClick
                    ? () => onCardClick(tier, slot)
                    : undefined
                }
              />
              {cardOverlay?.(tier, slot)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
