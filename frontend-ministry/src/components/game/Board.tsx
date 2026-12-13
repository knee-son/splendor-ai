import { useLayoutEffect, useRef } from "react";
import { GEMS, TIERS, type GameState, type Player } from "@/lib/splendor";
import Card, { CardBack } from "./Card";
import Noble from "./Noble";

interface Props {
  className?: string;
  state: GameState;
  legal?: Set<string>;
  hintKey?: string | null;
  selected?: string | null;
  focusPlayer?: Player;
  onCardClick?: (tier: number, slot: number) => void;
  onDeckClick?: (tier: number) => void;
  onCardDragStart?: (tier: number, slot: number) => void;
  onCardDragEnd?: () => void;
  onDeckDragStart?: (tier: number) => void;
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

/** Market slot wrapper: on mount, the card slides in from its tier's deck. */
function DealIn({
  tier,
  slot,
  active,
  children,
}: {
  tier: number;
  slot: number;
  active: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const deck = document.querySelector(`[data-fly="deck:${tier}"]`);
    if (!deck) return;
    const from = deck.getBoundingClientRect();
    const to = el.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const anim = el.animate(
      [
        {
          transform: `translate(${dx}px, ${dy}px) rotateY(90deg) scale(.9)`,
          opacity: 0.6,
        },
        { transform: "none", opacity: 1 },
      ],
      {
        duration: 450,
        easing: "cubic-bezier(0.2,0.8,0.2,1)",
        delay: slot * 60,
        fill: "backwards",
      },
    );
    return () => anim.cancel();
    // mount only: a new card gets a new key, hence a fresh mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={ref} data-fly={`slot:${tier}:${slot}`} className="relative">
      {children}
    </div>
  );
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
  onCardDragStart,
  onCardDragEnd,
  onDeckDragStart,
  cardOverlay,
  deckOverlay,
  className = "",
}: Props) {
  const hintMatches = (tier: number, slot: number) =>
    !!hintKey &&
    (hintKey === `buy:${tier}:${slot}` ||
      hintKey === `reserve:${tier}:${slot}`);

  return (
    <div className={`flex flex-col items-center gap-4 ${className}`}>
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
      {/* the market floats midway between the nobles and whatever sits below */}
      <div className="flex flex-1 flex-col items-center justify-center gap-[calc(var(--card-h)*0.08)]">
        {TIERS.map((tier) => (
          <div key={tier} className="flex items-start gap-3">
            <div className="flex flex-col items-center gap-1">
              <div className="relative" data-fly={`deck:${tier}`}>
                <CardBack
                  tier={tier}
                  hint={hintKey === `reserve_deck:${tier}`}
                  onClick={
                    onDeckClick && state.deck_counts[tier]
                      ? () => onDeckClick(tier)
                      : undefined
                  }
                  onDragStart={
                    onDeckDragStart && state.deck_counts[tier]
                      ? () => onDeckDragStart(tier)
                      : undefined
                  }
                  onDragEnd={onCardDragEnd}
                  className={state.deck_counts[tier] ? "" : "opacity-20"}
                />
                {deckOverlay?.(tier)}
              </div>
              <div className="font-serif text-[13px] leading-none whitespace-nowrap text-stone-400 italic lining-nums">
                {state.deck_counts[tier]
                  ? `${state.deck_counts[tier]} remaining`
                  : "empty"}
              </div>
            </div>
            <div className="mx-1 h-[70%] w-px self-center bg-gold-500/20" />
            {state.market[tier].map((card, slot) => (
              <DealIn
                key={card ? card.id : `empty-${tier}-${slot}`}
                tier={tier}
                slot={slot}
                active={!!card}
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
                  onDragStart={
                    card && onCardDragStart
                      ? () => onCardDragStart(tier, slot)
                      : undefined
                  }
                  onDragEnd={onCardDragEnd}
                />
                {cardOverlay?.(tier, slot)}
              </DealIn>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
