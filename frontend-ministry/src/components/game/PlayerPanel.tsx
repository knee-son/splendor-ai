import { SeatDot } from "@/components/game/GameLog";
import {
  GEMS,
  GEM_STYLE,
  SEAT_INFO,
  TOKENS,
  type Player,
  type SeatKind,
} from "@/lib/splendor";
import Token from "./Token";

interface Props {
  index: number;
  player: Player;
  name: string;
  kind: SeatKind;
  active?: boolean;
  thinking?: boolean;
  winner?: boolean;
  compact?: boolean;
}

export function BonusStack({
  gem,
  n,
  h = 30,
}: {
  gem: (typeof GEMS)[number];
  n: number;
  h?: number;
}) {
  const s = GEM_STYLE[gem];
  return (
    <div
      key={n}
      className={`animate-pop flex items-center justify-center rounded-md font-display font-bold tabular-nums transition ${n ? "" : "opacity-25"}`}
      style={{
        height: h,
        width: h * 0.78,
        fontSize: h * 0.5,
        color: s.text,
        background: `linear-gradient(160deg, rgba(255,255,255,.35), transparent 50%), ${s.fill}`,
        boxShadow: `0 0 0 1.5px ${s.ring}, 0 ${Math.min(n, 6)}px 0 -1px ${s.ring}, 0 4px 10px rgba(0,0,0,.6)`,
      }}
    >
      {n}
    </div>
  );
}

/** Scoreboard tile for any player. */
export default function PlayerPanel({
  index,
  player,
  name,
  kind,
  active,
  thinking,
  winner,
  compact,
}: Props) {
  const tokenTotal = TOKENS.reduce((a, t) => a + player.tokens[t], 0);
  return (
    <div
      data-fly={`panel:${index}`}
      className={`panel relative overflow-hidden px-4 py-3 transition duration-300 ${active ? "border-gold-300/70 shadow-[0_0_0_1px_rgba(233,207,122,.5),0_0_30px_-5px_rgba(233,207,122,.35)]" : ""} ${winner ? "border-gold-300" : ""}`}
    >
      {thinking && (
        <div className="shimmer pointer-events-none absolute inset-0" />
      )}
      <div className="flex items-center gap-3">
        <span
          className={`material-symbols-outlined text-xl ${active ? "text-gold-300" : "text-stone-400"}`}
        >
          {winner ? "trophy" : SEAT_INFO[kind].icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-sm font-bold tracking-wider text-gold-100">
            <SeatDot index={index} />
            {name}
          </div>
          <div className="font-serif text-[13px] leading-snug text-stone-400 lining-nums">
            {thinking
              ? "thinking…"
              : `${player.cards.length} cards · ${tokenTotal}/10 tokens · ${player.reserved.length} reserved`}
          </div>
        </div>
        <div
          key={player.points}
          className="animate-pop font-display text-3xl font-black gold-text tabular-nums"
        >
          {player.points}
        </div>
      </div>
      <div
        className={`mt-2.5 flex items-end justify-between gap-2 ${compact ? "" : ""}`}
      >
        <div className="flex gap-1.5">
          {GEMS.map((g) => (
            <div key={g} data-fly={`bonus:${index}:${g}`}>
              <BonusStack gem={g} n={player.bonuses[g]} h={compact ? 24 : 30} />
            </div>
          ))}
        </div>
        <div className="flex gap-1" data-fly={`tokens:${index}`}>
          {TOKENS.map((t) =>
            player.tokens[t] ? (
              <Token
                key={t}
                token={t}
                size={compact ? 20 : 24}
                count={player.tokens[t]}
              />
            ) : null,
          )}
        </div>
      </div>
      {player.nobles.length > 0 && (
        <div className="mt-2 flex items-center gap-1 font-serif text-[13px] text-gold-300">
          <span className="material-symbols-outlined text-sm">
            workspace_premium
          </span>
          {player.nobles.map((n) => n.name).join(", ")}
        </div>
      )}
    </div>
  );
}
