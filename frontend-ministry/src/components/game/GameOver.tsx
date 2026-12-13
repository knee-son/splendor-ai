import type { GameState, SeatKind } from "@/lib/splendor";

export interface MoveStat {
  turn: number;
  rank: number; // index in coach's list, -1 if outside the shortlist
  best: number; // win chance of the coach's top move
  chosen: number; // win chance of the move actually played
  bestLabel: string;
}

function Sparkline({ stats }: { stats: MoveStat[] }) {
  if (stats.length < 2) return null;
  const w = 320;
  const h = 80;
  const xs = (i: number) => (i / (stats.length - 1)) * w;
  const ys = (v: number) => h - v * h;
  const line = (f: (s: MoveStat) => number) =>
    stats
      .map(
        (s, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${ys(f(s)).toFixed(1)}`,
      )
      .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full overflow-visible">
      <line
        x1="0"
        x2={w}
        y1={h / 2}
        y2={h / 2}
        stroke="rgba(255,255,255,.08)"
        strokeDasharray="4 4"
      />
      <path
        d={`${line((s) => s.best)} L${w},${h} L0,${h} Z`}
        fill="rgba(233,207,122,.12)"
      />
      <path
        d={line((s) => s.best)}
        fill="none"
        stroke="#e9cf7a"
        strokeWidth="2"
      />
      <path
        d={line((s) => s.chosen)}
        fill="none"
        stroke="#6ee7b7"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
    </svg>
  );
}

interface Props {
  state: GameState;
  seats: SeatKind[];
  names: string[];
  stats: Record<number, MoveStat[]>;
  onRematch: () => void;
  onNewTable: () => void;
  onClose: () => void;
}

export default function GameOver({
  state,
  seats,
  names,
  stats,
  onRematch,
  onNewTable,
  onClose,
}: Props) {
  const ranked = state.players
    .map((p, i) => ({ p, i }))
    .sort(
      (a, b) => b.p.points - a.p.points || a.p.cards.length - b.p.cards.length,
    );
  const humanWon = state.winners.some((w) => seats[w] === "human");
  const humans = seats
    .map((s, i) => (s === "human" ? i : -1))
    .filter((i) => i >= 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm">
      <div className="panel animate-deal max-h-full w-full max-w-3xl overflow-y-auto border-gold-400/40 p-8">
        <div className="text-center">
          <span className="material-symbols-outlined text-5xl text-gold-300">
            {humanWon ? "trophy" : "military_tech"}
          </span>
          <h2 className="mt-1 font-display text-4xl font-black tracking-[0.12em] gold-text">
            {state.winners.length > 1
              ? "A SHARED VICTORY"
              : `${names[state.winners[0]].toUpperCase()} ${names[state.winners[0]] === "You" ? "WIN" : "WINS"}`}
          </h2>
          <p className="mt-1 font-serif text-lg text-stone-300 italic">
            after {state.round - 1} rounds of trading
          </p>
        </div>

        <div className="mt-6 space-y-2">
          {ranked.map(({ p, i }, place) => (
            <div
              key={i}
              className={`flex items-center gap-4 rounded-xl px-4 py-2.5 ${state.winners.includes(i) ? "bg-gold-500/15 ring-1 ring-gold-400/50" : "bg-white/[0.03]"}`}
            >
              <span className="w-6 font-display text-lg font-black text-gold-300">
                {place + 1}
              </span>
              <span className="flex-1 font-display font-bold text-gold-100">
                {names[i]}
              </span>
              <span className="text-xs text-stone-400">
                {p.cards.length} cards · {p.nobles.length} nobles
              </span>
              <span className="w-12 text-right font-display text-2xl font-black gold-text">
                {p.points}
              </span>
            </div>
          ))}
        </div>

        {humans.map((h) => {
          const s = stats[h] ?? [];
          if (!s.length) return null;
          const top1 = s.filter((x) => x.rank === 0).length / s.length;
          const top3 =
            s.filter((x) => x.rank >= 0 && x.rank < 3).length / s.length;
          const lost =
            s.reduce((a, x) => a + Math.max(0, x.best - x.chosen), 0) /
            s.length;
          const slip = [...s].sort(
            (a, b) => b.best - b.chosen - (a.best - a.chosen),
          )[0];
          const grade =
            top3 > 0.85 && lost < 0.03
              ? "S"
              : top3 > 0.7
                ? "A"
                : top3 > 0.5
                  ? "B"
                  : top3 > 0.3
                    ? "C"
                    : "D";
          return (
            <div
              key={h}
              className="mt-6 rounded-2xl bg-black/30 p-5 ring-1 ring-gold-500/20"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-gold-300">
                  auto_awesome
                </span>
                <span className="font-display text-sm font-bold tracking-widest text-gold-100">
                  COACH'S REPORT · {names[h].toUpperCase()}
                </span>
                <span className="ml-auto font-display text-3xl font-black gold-text">
                  {grade}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-white/[0.04] p-3">
                  <div className="font-display text-2xl font-black text-gold-100">
                    {Math.round(top1 * 100)}%
                  </div>
                  <div className="text-[11px] text-stone-400 uppercase">
                    matched the AI's best
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.04] p-3">
                  <div className="font-display text-2xl font-black text-gold-100">
                    {Math.round(top3 * 100)}%
                  </div>
                  <div className="text-[11px] text-stone-400 uppercase">
                    in the AI's top 3
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.04] p-3">
                  <div className="font-display text-2xl font-black text-gold-100">
                    {(lost * 100).toFixed(1)}
                  </div>
                  <div className="text-[11px] text-stone-400 uppercase">
                    avg win-% given up
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <div className="mb-1 flex gap-4 text-[11px] text-stone-400">
                  <span>
                    <span className="text-gold-300">━</span> best available win
                    chance
                  </span>
                  <span>
                    <span className="text-emerald-300">┅</span> your move
                  </span>
                </div>
                <Sparkline stats={s} />
              </div>
              {slip && slip.best - slip.chosen > 0.03 && (
                <p className="mt-3 font-serif text-[15px] text-stone-300">
                  <span className="text-rose-300">Biggest slip</span> — round{" "}
                  {slip.turn}: the coach preferred{" "}
                  <span className="text-gold-100 italic">
                    “{slip.bestLabel.toLowerCase()}”
                  </span>
                  , worth about {Math.round((slip.best - slip.chosen) * 100)}{" "}
                  points of win chance.
                </p>
              )}
            </div>
          );
        })}

        <div className="mt-8 flex justify-center gap-3">
          <button className="btn-gold" onClick={onRematch}>
            Rematch
          </button>
          <button className="btn-ghost" onClick={onNewTable}>
            New table
          </button>
          <button className="btn-ghost" onClick={onClose}>
            View board
          </button>
        </div>
      </div>
    </div>
  );
}
