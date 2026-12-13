import { useState } from "react";
import { Link } from "react-router-dom";
import { SEAT_INFO, type SeatKind } from "@/lib/splendor";

const CHOICES: SeatKind[] = ["mcts", "greedy", "random", "human"];

interface Props {
  onStart: (seats: SeatKind[]) => void;
  error: string | null;
  loading?: boolean;
}

export default function SetupScreen({ onStart, error, loading }: Props) {
  const [opponents, setOpponents] = useState<SeatKind[]>(["mcts", "greedy"]);

  const setSeat = (i: number, k: SeatKind) =>
    setOpponents((o) => o.map((x, j) => (j === i ? k : x)));

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-8 p-8">
      <Link
        to="/"
        className="flex items-center gap-1 text-sm text-stone-400 hover:text-gold-100"
      >
        <span className="material-symbols-outlined text-base">arrow_back</span>{" "}
        back
      </Link>
      <div className="text-center">
        <h1 className="font-display text-5xl font-black tracking-[0.15em] gold-text">
          SET THE TABLE
        </h1>
        <p className="mt-2 font-serif text-xl text-stone-300 italic">
          Choose who sits across from you.
        </p>
      </div>

      <div className="panel w-full max-w-3xl p-6">
        <div className="mb-4 flex items-center gap-3 rounded-xl bg-gold-500/10 px-4 py-3 ring-1 ring-gold-400/40">
          <span className="material-symbols-outlined text-gold-300">
            person
          </span>
          <span className="font-display font-bold tracking-wider text-gold-100">
            Seat 1 · You
          </span>
          <span className="ml-auto text-xs text-stone-400">you move first</span>
        </div>
        <div className="space-y-3">
          {opponents.map((k, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="w-16 font-display text-xs tracking-widest text-stone-400">
                SEAT {i + 2}
              </span>
              <div className="grid flex-1 grid-cols-4 gap-2">
                {CHOICES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setSeat(i, c)}
                    className={`rounded-xl px-3 py-2.5 text-left transition ${k === c ? "bg-gold-500/15 ring-1 ring-gold-300" : "bg-white/[0.03] ring-1 ring-white/10 hover:ring-gold-500/40"}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`material-symbols-outlined text-base ${k === c ? "text-gold-300" : "text-stone-400"}`}
                      >
                        {SEAT_INFO[c].icon}
                      </span>
                      <span className="font-display text-sm font-bold text-gold-100">
                        {SEAT_INFO[c].title}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] leading-tight text-stone-400">
                      {SEAT_INFO[c].blurb}
                    </div>
                  </button>
                ))}
              </div>
              <button
                disabled={opponents.length <= 1}
                onClick={() => setOpponents((o) => o.filter((_, j) => j !== i))}
                className="material-symbols-outlined rounded-lg p-1 text-stone-500 hover:text-rose-300 disabled:opacity-20"
                aria-label="remove seat"
              >
                close
              </button>
            </div>
          ))}
        </div>
        {opponents.length < 3 && (
          <button
            className="btn-ghost mt-4 w-full"
            onClick={() => setOpponents((o) => [...o, "greedy"])}
          >
            + Add a seat
          </button>
        )}
      </div>

      {error && (
        <div className="max-w-xl rounded-xl border border-rose-400/40 bg-rose-950/50 px-4 py-2 text-center text-sm text-rose-100">
          {error}
        </div>
      )}

      <button
        className="btn-gold px-12 py-4 text-base"
        disabled={loading}
        onClick={() => onStart(["human", ...opponents])}
      >
        {loading ? "Shuffling…" : "Deal the cards"}
      </button>
    </div>
  );
}
