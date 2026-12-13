import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import Board from "@/components/game/Board";
import GameLog from "@/components/game/GameLog";
import PlayerPanel from "@/components/game/PlayerPanel";
import { SEAT_INFO, WS, type GameView, type SeatKind } from "@/lib/splendor";

type BotKind = Exclude<SeatKind, "human">;
const BOTS: BotKind[] = ["mcts", "greedy", "random"];

interface Result {
  games: number;
  winners: number[];
  scores: number[];
  tally: number[];
  seats: BotKind[];
}

export default function ArenaPage() {
  const [lineup, setLineup] = useState<BotKind[]>([
    "mcts",
    "greedy",
    "greedy",
    "random",
  ]);
  const [delay, setDelay] = useState(0.35);
  const [running, setRunning] = useState(false);
  const [connected, setConnected] = useState(false);
  const [view, setView] = useState<GameView | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [gameNo, setGameNo] = useState(0);
  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    const sock = new WebSocket(`${WS}/arena`);
    ws.current = sock;
    sock.onopen = () => setConnected(true);
    sock.onclose = () => {
      setConnected(false);
      setRunning(false);
    };
    sock.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === "new_game") {
        setGameNo(msg.game);
        setView(msg);
      } else if (msg.type === "move") setView(msg);
      else if (msg.type === "game_over") setResults((r) => [...r, msg]);
      else if (msg.type === "stopped") setRunning(false);
    };
    return () => sock.close();
  }, []);

  const send = (m: object) =>
    ws.current?.readyState === WebSocket.OPEN &&
    ws.current.send(JSON.stringify(m));
  const start = () => {
    setResults([]);
    send({ cmd: "start", seats: lineup, delay });
    setRunning(true);
  };
  const stop = () => send({ cmd: "stop" });

  const latest = results[results.length - 1];
  const seats = (view?.seats ?? lineup) as BotKind[];
  const names = useMemo(
    () => seats.map((s, i) => `${SEAT_INFO[s].title} ${i + 1}`),
    [seats],
  );
  const state = view?.state;
  const avgScore = (i: number) =>
    results.length
      ? results.reduce((a, r) => a + (r.scores[i] ?? 0), 0) / results.length
      : 0;

  return (
    <div
      className="flex h-full flex-col"
      style={{
        ["--card-h" as string]: "clamp(88px, 15.5vh, 176px)",
        ["--noble-s" as string]: "calc(var(--card-h) * 0.6)",
      }}
    >
      <header className="flex items-center justify-between border-b border-gold-500/15 px-6 py-3">
        <Link
          to="/"
          className="flex items-center gap-2 font-display text-lg font-black tracking-[0.2em] gold-text"
        >
          <span className="material-symbols-outlined text-gold-300">
            diamond
          </span>{" "}
          SPLENDOR·AI
        </Link>
        <div className="font-display text-sm tracking-widest text-gold-100">
          THE ARENA{" "}
          {gameNo > 0 && (
            <span className="text-stone-400">
              · GAME {gameNo} · ROUND {state?.round}
            </span>
          )}
        </div>
        <div
          className={`flex items-center gap-2 text-xs ${connected ? "text-emerald-300" : "text-rose-300"}`}
        >
          <span
            className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-rose-400"}`}
          />
          {connected ? "live" : "backend offline"}
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[330px_minmax(0,1fr)_320px] gap-5 p-5">
        <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto">
          <div className="panel p-4">
            <div className="mb-3 font-display text-sm font-bold tracking-widest text-gold-100">
              LINEUP
            </div>
            <div className="space-y-2">
              {lineup.map((k, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-5 font-display text-xs text-stone-400">
                    {i + 1}
                  </span>
                  <div className="grid flex-1 grid-cols-3 gap-1">
                    {BOTS.map((b) => (
                      <button
                        key={b}
                        disabled={running}
                        onClick={() =>
                          setLineup((l) => l.map((x, j) => (j === i ? b : x)))
                        }
                        className={`truncate rounded-lg px-1 py-1.5 text-[10.5px] font-semibold transition disabled:opacity-50 ${k === b ? "bg-gold-500/20 text-gold-100 ring-1 ring-gold-300" : "bg-white/[0.04] text-stone-400 hover:text-stone-200"}`}
                      >
                        {SEAT_INFO[b].title}
                      </button>
                    ))}
                  </div>
                  <button
                    disabled={running || lineup.length <= 2}
                    onClick={() =>
                      setLineup((l) => l.filter((_, j) => j !== i))
                    }
                    className="material-symbols-outlined text-base text-stone-500 hover:text-rose-300 disabled:opacity-20"
                  >
                    close
                  </button>
                </div>
              ))}
              {lineup.length < 4 && !running && (
                <button
                  className="btn-ghost w-full py-1.5"
                  onClick={() => setLineup((l) => [...l, "greedy"])}
                >
                  + seat
                </button>
              )}
            </div>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs text-stone-400">
                <span>Pace</span>
                <span>
                  {delay === 0 ? "ludicrous" : `${delay.toFixed(2)}s / move`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1.2}
                step={0.05}
                value={1.2 - delay}
                onChange={(e) => {
                  const d =
                    Math.round((1.2 - Number(e.target.value)) * 100) / 100;
                  setDelay(d);
                  send({ cmd: "speed", delay: d });
                }}
                className="w-full accent-[#dcb54f]"
              />
            </div>
            <button
              className="btn-gold mt-4 w-full"
              disabled={!connected}
              onClick={running ? stop : start}
            >
              {running ? "Stop the tournament" : "Start tournament"}
            </button>
          </div>

          <div className="panel p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-sm font-bold tracking-widest text-gold-100">
                STANDINGS
              </span>
              <span className="text-xs text-stone-400">
                {results.length} games
              </span>
            </div>
            {(latest?.seats ?? lineup).map((b, i) => {
              const wins = latest?.tally[i] ?? 0;
              const rate = results.length ? wins / results.length : 0;
              return (
                <div key={i} className="mb-2.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-200">
                      {SEAT_INFO[b].title} {i + 1}
                    </span>
                    <span className="text-stone-400 tabular-nums">
                      {wins.toFixed(wins % 1 ? 1 : 0)}W ·{" "}
                      {Math.round(rate * 100)}% · avg {avgScore(i).toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-gold-700 to-gold-300 transition-all duration-700"
                      style={{ width: `${rate * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {results.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {results.slice(-40).map((r, k) => (
                  <span
                    key={k}
                    title={`game ${r.games}: ${r.scores.join("-")}`}
                    className="flex h-5 w-5 items-center justify-center rounded bg-white/[0.06] text-[10px] font-bold text-gold-100"
                  >
                    {r.winners.map((w) => w + 1).join("")}
                  </span>
                ))}
              </div>
            )}
          </div>
        </aside>

        <section className="flex min-h-0 items-center justify-center">
          {state ? (
            <Board state={state} />
          ) : (
            <div className="text-center">
              <span className="material-symbols-outlined text-6xl text-gold-500/60">
                swords
              </span>
              <p className="mt-2 font-serif text-xl text-stone-300 italic">
                Pick a lineup and let the machines duel.
              </p>
              <p className="mt-1 text-sm text-stone-500">
                Grandmaster searches hundreds of possible futures per move.
              </p>
            </div>
          )}
        </section>

        <aside className="flex min-h-0 flex-col gap-3">
          {state?.players.map((p, i) => (
            <PlayerPanel
              key={i}
              index={i}
              player={p}
              name={names[i]}
              kind={seats[i]}
              active={state.phase !== "over" && state.current === i}
              winner={state.phase === "over" && state.winners.includes(i)}
              compact
            />
          ))}
          {view && <GameLog log={view.log} names={names} />}
        </aside>
      </main>
    </div>
  );
}
