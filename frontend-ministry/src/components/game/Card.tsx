import {
  CARD_BACK,
  GEMS,
  TOKEN_IMAGES,
  cardArt,
  type Card as CardType,
} from "@/lib/splendor";
import { CostPip } from "./Token";

interface Props {
  card: CardType | null;
  height?: number | string;
  affordable?: boolean;
  hint?: boolean;
  selected?: boolean;
  onClick?: () => void;
  /** makes the card draggable (HTML drag and drop) */
  onDragStart?: () => void;
  onDragEnd?: () => void;
  children?: React.ReactNode;
  className?: string;
}

/** A development card: oil-painting art, prestige, bonus gem and cost pips. */
export default function Card({
  card,
  height = "var(--card-h)",
  affordable,
  hint,
  selected,
  onClick,
  onDragStart,
  onDragEnd,
  children,
  className = "",
}: Props) {
  const style = { height, aspectRatio: "4 / 5.4" } as React.CSSProperties;

  if (!card) {
    return (
      <div
        style={style}
        className={`rounded-xl border border-dashed border-gold-500/15 ${className}`}
      />
    );
  }
  if (card.hidden) {
    return <CardBack tier={card.tier} height={height} className={className} />;
  }

  return (
    <div
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
      draggable={!!onDragStart}
      onDragStart={
        onDragStart
          ? (e) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", String(card.id));
              onDragStart();
            }
          : undefined
      }
      onDragEnd={onDragEnd}
      style={style}
      className={`group relative shrink-0 overflow-hidden rounded-xl bg-velvet-800 transition duration-200 [container-type:size]
        ${onClick ? "cursor-pointer hover:-translate-y-1 hover:shadow-[0_16px_30px_-10px_rgba(0,0,0,.9)]" : ""}
        ${selected ? "-translate-y-1.5 ring-2 ring-gold-300" : ""}
        ${hint ? "hint-glow" : ""}
        ${affordable && !hint && !selected ? "ring-2 ring-emerald-400/70" : "ring-1 ring-black/60"}
        shadow-[0_8px_20px_-8px_rgba(0,0,0,.9)] ${className}`}
    >
      <img
        src={cardArt(card)}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
      {/* header: cream fade from the right, just behind the bonus gem */}
      <div
        className="absolute top-0 right-0 h-[22%] w-[65%] bg-gradient-to-l from-[#f6ecd2]/95 via-[#e6d6ae]/60 to-transparent"
        style={{
          maskImage: "linear-gradient(to bottom, #000 65%, transparent)",
          WebkitMaskImage: "linear-gradient(to bottom, #000 65%, transparent)",
        }}
      />
      <div className="absolute inset-x-0 top-0 flex h-[20%] items-center justify-between px-[7%]">
        <span
          className="font-display leading-none font-bold text-[#f6ecd2]"
          style={{
            fontSize: "14cqh",
            textShadow: "0 1px 2px rgba(0,0,0,.9), 0 0 8px rgba(0,0,0,.6)",
          }}
        >
          {card.prestige || ""}
        </span>
        <img
          src={TOKEN_IMAGES[card.engine]}
          alt={card.engine}
          className="object-contain drop-shadow"
          style={{ height: "15cqh" }}
        />
      </div>
      {/* cost */}
      <div className="absolute bottom-[5%] left-[6%] flex flex-col-reverse gap-[3cqh]">
        {GEMS.filter((g) => card.cost[g]).map((g) => (
          <CostPip key={g} gem={g} n={card.cost[g]} size="12cqh" />
        ))}
      </div>
      {/* tier dots */}
      <div className="absolute right-[7%] bottom-[5%] flex gap-[2cqh]">
        {Array.from({ length: card.tier }, (_, i) => (
          <span
            key={i}
            className="rounded-full bg-gold-300/90 shadow"
            style={{ width: "3.5cqh", height: "3.5cqh" }}
          />
        ))}
      </div>
      {children}
    </div>
  );
}

const BACK_METALS: Record<
  number,
  { filter: string; sheen: string; rim: string }
> = {
  1: {
    filter:
      "sepia(1) saturate(2.4) hue-rotate(-22deg) brightness(0.78) contrast(1.1)",
    sheen:
      "linear-gradient(135deg, rgba(255,214,180,.55) 0%, transparent 45%, rgba(60,20,5,.6) 100%)",
    rim: "rgba(214,128,78,.85)",
  },
  2: {
    filter: "grayscale(1) brightness(0.82) contrast(1.2)",
    sheen:
      "linear-gradient(135deg, rgba(255,255,255,.5) 0%, rgba(190,210,230,.1) 45%, rgba(20,30,45,.6) 100%)",
    rim: "rgba(214,224,236,.85)",
  },
  3: {
    filter:
      "sepia(1) saturate(2.1) hue-rotate(4deg) brightness(0.86) contrast(1.12)",
    sheen:
      "linear-gradient(135deg, rgba(255,240,190,.5) 0%, transparent 45%, rgba(70,40,0,.55) 100%)",
    rim: "rgba(247,206,104,.9)",
  },
};

export function CardBack({
  tier,
  height = "var(--card-h)",
  count,
  onClick,
  onDragStart,
  onDragEnd,
  hint,
  className = "",
}: {
  tier: number;
  height?: number | string;
  count?: number;
  onClick?: () => void;
  /** makes the pile draggable (HTML drag and drop), for a blind reserve */
  onDragStart?: () => void;
  onDragEnd?: () => void;
  hint?: boolean;
  className?: string;
}) {
  // Tiers climb in metal: I copper, II silver, III gold. Each recolours the
  // beige engraving with a filter, then a sheen and a rim in that metal.
  const metal = BACK_METALS[tier] ?? BACK_METALS[1];
  return (
    <div
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
      draggable={!!onDragStart}
      onDragStart={
        onDragStart
          ? (e) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", `deck:${tier}`);
              onDragStart();
            }
          : undefined
      }
      onDragEnd={onDragEnd}
      style={{ height, aspectRatio: "4 / 5.4" }}
      className={`relative shrink-0 overflow-hidden rounded-xl ring-1 ring-black/60 shadow-[0_8px_20px_-8px_rgba(0,0,0,.9)] [container-type:size] ${onClick ? "cursor-pointer transition hover:-translate-y-1" : ""} ${hint ? "hint-glow" : ""} ${className}`}
    >
      <img
        src={CARD_BACK}
        alt="deck"
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ filter: metal.filter }}
      />
      <div
        className="absolute inset-0 mix-blend-soft-light"
        style={{ background: metal.sheen }}
      />
      <div
        className="pointer-events-none absolute inset-0 rounded-xl"
        style={{ boxShadow: `inset 0 0 0 2px ${metal.rim}` }}
      />
      <div className="absolute inset-x-0 bottom-[6%] flex justify-center gap-[3cqh]">
        {Array.from({ length: tier }, (_, i) => (
          <span
            key={i}
            className="rounded-full bg-gold-100 shadow ring-1 ring-black/60"
            style={{ width: "5cqh", height: "5cqh" }}
          />
        ))}
      </div>
      {count !== undefined && (
        <span
          className="absolute top-[4%] right-[5%] rounded-md bg-black/60 px-1.5 font-semibold text-gold-100 tabular-nums"
          style={{ fontSize: "9cqh" }}
        >
          {count}
        </span>
      )}
    </div>
  );
}
