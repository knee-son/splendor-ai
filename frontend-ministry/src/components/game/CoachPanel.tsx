import type { CoachAdvice } from "@/lib/splendor";
import Tooltip from "./Tooltip";

interface Props {
  advice: CoachAdvice | null;
  loading: boolean;
  idle?: boolean;
  enabled: boolean;
  onToggle: () => void;
  onHover: (key: string | null) => void;
  onPlay?: (key: string) => void;
}

function pct(x: number) {
  return `${Math.round(x * 100)}%`;
}

export default function CoachPanel({
  advice,
  loading,
  idle,
  enabled,
  onToggle,
  onHover,
  onPlay,
}: Props) {
  const best = advice?.moves[0]?.win_rate ?? 0;
  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-gold-300">
            auto_awesome
          </span>
          <span className="font-display text-sm font-bold tracking-widest text-gold-100">
            AI COACH
          </span>
        </div>
        <button
          onClick={onToggle}
          className={`group/tip relative h-6 w-11 cursor-pointer rounded-full transition ${enabled ? "bg-gold-500" : "bg-stone-700"}`}
          aria-label="toggle coach"
          aria-describedby="coach-toggle-tip"
        >
          <Tooltip id="coach-toggle-tip">
            {enabled ? "Turn off" : "Turn on"}
          </Tooltip>
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-[22px]" : "left-0.5"}`}
          />
        </button>
      </div>
      {!enabled ? (
        <p className="mt-3 font-serif text-[15px] text-stone-400 italic">
          The coach is watching quietly. You'll still get a full report at the
          end.
        </p>
      ) : idle ? (
        <p className="mt-3 font-serif text-[15px] text-stone-400 italic">
          Studying the table. The coach speaks up on your turn.
        </p>
      ) : loading || !advice ? (
        <div className="mt-4 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="shimmer h-9 rounded-lg bg-white/5" />
          ))}
          <p className="text-center text-xs text-stone-400">
            Simulating futures…
          </p>
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-xs tracking-wide text-stone-400 uppercase">
              Win chance (best line)
            </span>
            <span className="font-display text-2xl font-black gold-text">
              {pct(advice.win_chance)}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-gold-700 to-gold-300 transition-all duration-700"
              style={{ width: pct(advice.win_chance) }}
            />
          </div>
          <ul className="mt-3 space-y-1.5">
            {advice.moves.slice(0, 4).map((m, i) => (
              <li key={m.key}>
                <button
                  onMouseEnter={() => onHover(m.key)}
                  onMouseLeave={() => onHover(null)}
                  onClick={() => onPlay?.(m.key)}
                  className={`group flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition hover:bg-gold-500/10 ${i === 0 ? "bg-gold-500/10 ring-1 ring-gold-400/40" : ""}`}
                >
                  <span
                    className={`font-display text-xs font-bold ${i === 0 ? "text-gold-300" : "text-stone-500"}`}
                  >
                    {i + 1}
                  </span>
                  <span className="flex-1 truncate text-stone-200">
                    {m.label}
                  </span>
                  <span
                    className={`tabular-nums text-xs font-semibold ${m.win_rate >= best - 0.02 ? "text-emerald-300" : m.win_rate >= best - 0.08 ? "text-amber-300" : "text-rose-300"}`}
                  >
                    {pct(m.win_rate)}
                  </span>
                  <span className="material-symbols-outlined text-base text-gold-300 opacity-0 transition group-hover:opacity-100">
                    play_arrow
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-stone-500">
            Hover a move to see it on the board · click to play it
          </p>
        </>
      )}
    </div>
  );
}
