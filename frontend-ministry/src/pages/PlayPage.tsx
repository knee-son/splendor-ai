import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";

import Board from "@/components/game/Board";
import Card from "@/components/game/Card";
import CoachPanel from "@/components/game/CoachPanel";
import { useFlights } from "@/components/game/FlightLayer";
import GameLog from "@/components/game/GameLog";
import Noble from "@/components/game/Noble";
import PlayerPanel from "@/components/game/PlayerPanel";
import Token from "@/components/game/Token";
import GameOver, { type MoveStat } from "@/components/game/GameOver";
import SetupScreen from "@/components/game/SetupScreen";
import { dropOutcome, type DropOutcome } from "@/lib/drop";
import { hits, useTouchDrop } from "@/lib/touchDrag";
import { planFlights } from "@/lib/flights";
import {
  GEMS,
  GEM_STYLE,
  GILT,
  TOKENS,
  TOKEN_IMAGES,
  actionKey,
  api,
  seatName,
  type Action,
  type CoachAdvice,
  type Gem,
  type GameView,
  type SeatKind,
  type Token as TokenType,
} from "@/lib/splendor";

type Selection =
  | { kind: "market"; tier: number; slot: number }
  | { kind: "deck"; tier: number }
  | { kind: "reserved"; index: number }
  | null;

function gemsToAction(sel: Gem[]): Action | null {
  if (!sel.length) return null;
  if (sel.length === 2 && sel[0] === sel[1])
    return { type: "take2", gem: sel[0] };
  return { type: "take3", gems: sel };
}

function OverlayButton({
  label,
  icon,
  onClick,
  disabled,
  primary,
}: {
  label: string;
  icon: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-display text-xs font-bold tracking-wide uppercase shadow-lg transition disabled:cursor-not-allowed disabled:opacity-35 ${primary ? "bg-gold-400 text-velvet-950 hover:bg-gold-300" : "bg-velvet-950/90 text-gold-100 ring-1 ring-gold-400/50 hover:bg-velvet-800"}`}
    >
      <span className="material-symbols-outlined text-sm">{icon}</span>
      {label}
    </button>
  );
}

// a treasury pile seen straight from the side: one chip edge per token, stacked
// upward; picked chips lift off the top
const CHIP = 40;
const CHIP_EDGE = 8;
function ChipStack({
  token,
  count,
  picked,
  reserve,
}: {
  token: TokenType;
  count: number;
  picked: number;
  reserve: number;
}) {
  const s = GEM_STYLE[token];
  return (
    <div
      className="flex flex-col-reverse items-center"
      style={{ width: CHIP, height: reserve * (CHIP_EDGE + 1) + 32 }}
    >
      {count === 0 ? (
        <div
          className="rounded-[3px] border border-dashed border-stone-600"
          style={{ width: CHIP, height: CHIP_EDGE }}
        />
      ) : (
        Array.from({ length: count }, (_, i) => {
          const lifted = count - 1 - i < picked;
          return (
            <div
              key={i}
              className="shrink-0 rounded-[3px] transition-transform"
              style={{
                width: CHIP,
                height: CHIP_EDGE,
                transform: lifted ? "translateY(-6px)" : undefined,
                marginTop: 1,
                // a coin's edge: cylinder shading over the jewel colour,
                // gilt along its top and bottom rims
                background: `linear-gradient(to right, rgba(0,0,0,.4), transparent 30%, rgba(255,255,255,.16) 50%, transparent 70%, rgba(0,0,0,.4)), ${s.fill}`,
                boxShadow: `inset 0 1px 0 ${GILT}, inset 0 -1px 0 color-mix(in srgb, ${GILT} 55%, black), inset 1px 0 0 ${s.ring}, inset -1px 0 0 ${s.ring}`,
              }}
            />
          );
        })
      )}
      {/* sits right on top of the pile */}
      <img
        src={TOKEN_IMAGES[token]}
        alt=""
        draggable={false}
        className={`mb-1 h-5 w-5 shrink-0 object-contain drop-shadow ${count === 0 ? "opacity-30 grayscale" : ""}`}
        style={
          token === "onyx"
            ? { filter: "drop-shadow(0 0 1px rgba(214,211,209,.8))" }
            : undefined
        }
      />
    </div>
  );
}

// one drop zone of your area while a market card is dragged over it
function DropZone({
  icon,
  label,
  enabled,
  active,
  className = "",
}: {
  icon: string;
  label: string;
  enabled: boolean;
  active: boolean;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-1 items-center justify-center gap-2 transition ${
        !enabled
          ? "bg-rose-950/60 text-rose-200/80"
          : active
            ? "bg-gold-500/25 text-gold-100 ring-2 ring-gold-300 ring-inset"
            : "bg-velvet-950/60 text-gold-100/80"
      } ${className}`}
    >
      <span className="material-symbols-outlined">{icon}</span>
      {label}
    </div>
  );
}

// the human whose hand we show
function handIndex(view: GameView): number {
  const { state } = view;
  if (view.seats[state.current] === "human") return state.current;
  const last = [...view.log]
    .reverse()
    .find((e) => view.seats[e.player] === "human");
  return last ? last.player : Math.max(0, view.seats.indexOf("human"));
}

export default function PlayPage() {
  const [seats, setSeats] = useState<SeatKind[] | null>(null);
  const [view, setView] = useState<GameView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<Gem[]>([]);
  const [selCard, setSelCard] = useState<Selection>(null);
  // card being dragged (slot null: the top of a deck pile, for a blind
  // reserve), and which zone of your area it's over
  const [drag, setDrag] = useState<{
    tier: number;
    slot: number | null;
  } | null>(null);
  const [dropSide, setDropSide] = useState<"buy" | "reserve" | null>(null);
  const [coachOn, setCoachOn] = useState(false);
  const [chipView, setChipViewState] = useState<"stack" | "row">(() =>
    localStorage.getItem("treasuryChipView") === "row" ? "row" : "stack",
  );
  const setChipView = (v: "stack" | "row") => {
    setChipViewState(v);
    localStorage.setItem("treasuryChipView", v);
  };
  const [advice, setAdvice] = useState<{
    key: string;
    data: CoachAdvice;
  } | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<number, MoveStat[]>>({});
  const [showResult, setShowResult] = useState(true);
  const requested = useRef<string | null>(null);
  const { layer, run, cancel } = useFlights();
  const viewRef = useRef<GameView | null>(null);
  const gameRef = useRef<string | null>(null);

  const state = view?.state;
  const legal = useMemo(() => new Set(view?.legal ?? []), [view]);
  const names = useMemo(
    () => (view ? view.seats.map((_, i) => seatName(view.seats, i)) : []),
    [view],
  );
  const humanTurn =
    !!view &&
    !!state &&
    state.phase !== "over" &&
    view.seats[state.current] === "human";
  // tallest pile a stack can reach this game: starting gem count (4/5/7) or gold's 5
  const pileHeight = state
    ? Math.max(5, { 2: 4, 3: 5 }[state.players.length] ?? 7)
    : 7;
  const turnKey =
    view && state ? `${view.id}:${state.turn}:${state.phase}` : "";
  const liveAdvice = advice && advice.key === turnKey ? advice.data : null;

  const meIdx = useMemo(() => (view ? handIndex(view) : 0), [view]);
  const me = state?.players[meIdx];

  // every view from the server lands here: fly the pieces, then commit
  const applyView = useCallback(
    async (next: GameView) => {
      if (gameRef.current !== next.id) return; // stale: game was replaced
      const prev = viewRef.current;
      if (!prev || prev.id !== next.id) {
        viewRef.current = next;
        setView(next);
        return;
      }
      let restore = () => {};
      try {
        restore = await run(
          planFlights(prev.state, next.state, handIndex(prev)),
        );
      } catch {
        // animation is cosmetic: fall through and commit
      }
      if (gameRef.current !== next.id) {
        restore();
        return;
      }
      viewRef.current = next;
      flushSync(() => setView(next));
      restore();
    },
    [run],
  );

  const start = useCallback(
    async (s: SeatKind[]) => {
      setError(null);
      setSeats(s);
      setStats({});
      setAdvice(null);
      setSel([]);
      setSelCard(null);
      setShowResult(true);
      setView(null);
      viewRef.current = null;
      gameRef.current = null;
      cancel();
      requested.current = null;
      try {
        const g = await api.newGame(s);
        gameRef.current = g.id;
        viewRef.current = g;
        setView(g);
      } catch (e) {
        setError(
          `Couldn't reach the backend (${(e as Error).message}). Is it running on port 5000?`,
        );
      }
    },
    [cancel],
  );

  const newTable = useCallback(() => {
    cancel();
    setSeats(null);
    setView(null);
    viewRef.current = null;
    gameRef.current = null;
  }, [cancel]);

  // ----- bots take their turns
  useEffect(() => {
    if (!view || !state || state.phase === "over" || busy) return;
    const kind = view.seats[state.current];
    if (kind === "human") return;
    const t = setTimeout(
      async () => {
        setBusy(true);
        try {
          await applyView(await api.bot(view.id));
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      },
      kind === "mcts" ? 250 : 700,
    );
    return () => clearTimeout(t);
  }, [view, state, busy, applyView]);

  // ----- coach analyses every human turn (shown only when enabled)
  useEffect(() => {
    if (!view || !humanTurn || state?.phase !== "play") return;
    if (requested.current === turnKey) return;
    requested.current = turnKey;
    api
      .coach(view.id, 1.2)
      .then((data) => setAdvice({ key: turnKey, data }))
      .catch(() => {});
  }, [view, humanTurn, state, turnKey]);

  const act = useCallback(
    async (action: Action) => {
      if (!view || !state || busy) return;
      const key = actionKey(action);
      if (!legal.has(key)) return;
      if (liveAdvice && state.phase === "play") {
        const rank = liveAdvice.moves.findIndex((m) => m.key === key);
        const best = liveAdvice.moves[0];
        const chosen = liveAdvice.moves[rank];
        const stat: MoveStat = {
          turn: state.round,
          rank,
          best: best.win_rate,
          chosen: chosen ? chosen.win_rate : Math.max(0, best.win_rate - 0.12),
          bestLabel: best.label,
        };
        setStats((s) => ({
          ...s,
          [state.current]: [...(s[state.current] ?? []), stat],
        }));
      }
      setBusy(true);
      setSel([]);
      setSelCard(null);
      setHoverKey(null);
      try {
        await applyView(await api.act(view.id, action));
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [view, state, busy, legal, liveAdvice, applyView],
  );

  const playKey = useCallback(
    (key: string) => {
      const move = liveAdvice?.moves.find((m) => m.key === key);
      if (move) act(move.action);
    },
    [liveAdvice, act],
  );

  // keyboard: Esc clears, Enter confirms gem pick
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSel([]);
        setSelCard(null);
      }
      if (e.key === "Enter") {
        const a = gemsToAction(sel);
        if (a) act(a);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel, act]);

  // a touch drag of a market card, onto your area (set once the game's up)
  const handRef = useRef<HTMLDivElement>(null);
  const onHandTouch = useRef<
    ((x: number, y: number, drop: boolean) => void) | null
  >(null);
  useTouchDrop((x, y, drop) => onHandTouch.current?.(x, y, drop));
  onHandTouch.current = null;

  if (!seats || !view || !state || !me) {
    return (
      <SetupScreen
        onStart={start}
        error={error}
        loading={!!seats && !view && !error}
      />
    );
  }

  const canPick = humanTurn && state.phase === "play" && !busy;
  const dropFor = (t: number, s: number | null): DropOutcome =>
    canPick ? dropOutcome(legal, t, s) : "none";
  const dragOutcome = drag ? dropFor(drag.tier, drag.slot) : null;
  const blind = drag?.slot === null;

  // anything buyable splits your area: buy on the left, reserve on the right
  const split = dragOutcome === "buy" || dragOutcome === "choose";
  const canReserve = dragOutcome === "reserve" || dragOutcome === "choose";
  const sideAt = (el: HTMLElement, x: number) => {
    if (!split) return dragOutcome === "reserve" ? "reserve" : null;
    const r = el.getBoundingClientRect();
    if (x < r.left + r.width / 2) return "buy";
    return canReserve ? "reserve" : null;
  };
  const dropOn = (side: "buy" | "reserve" | null) => {
    const d = drag;
    setDrag(null);
    setDropSide(null);
    if (!d || !side) return;
    if (d.slot === null) act({ type: "reserve_deck", tier: d.tier });
    else act({ type: side, tier: d.tier, slot: d.slot });
  };

  const onHandDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const side = sideAt(e.currentTarget, e.clientX);
    if (side !== dropSide) setDropSide(side);
    if (side) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    }
  };
  const onHandDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null))
      setDropSide(null);
  };
  const onHandDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dropOn(sideAt(e.currentTarget, e.clientX));
  };

  onHandTouch.current = (x, y, drop) => {
    if (!drag || !handRef.current) return;
    const side = hits(handRef, x, y) ? sideAt(handRef.current, x) : null;
    if (drop) dropOn(side);
    else if (side !== dropSide) setDropSide(side);
  };

  const pending = gemsToAction(sel);
  const pendingLegal = pending ? legal.has(actionKey(pending)) : false;
  const hintKey =
    hoverKey ??
    (coachOn && humanTurn && liveAdvice ? liveAdvice.moves[0]?.key : null);
  const hintGems: TokenType[] = hintKey?.startsWith("take3:")
    ? (hintKey.slice(6).split(",") as Gem[])
    : hintKey?.startsWith("take2:")
      ? [hintKey.slice(6) as Gem]
      : [];

  function toggleGem(g: Gem) {
    if (!canPick || !state) return;
    setSelCard(null);
    setSel((cur) => {
      if (cur.length === 1 && cur[0] === g && state.bank[g] >= 4) return [g, g];
      if (cur.length === 2 && cur[0] === g && cur[1] === g) return [];
      if (cur.includes(g)) return cur.filter((x) => x !== g);
      if (cur.length === 2 && cur[0] === cur[1]) return [g];
      if (cur.length >= 3) return cur;
      return [...cur, g];
    });
  }

  const marketOverlay = (tier: number, slot: number) => {
    if (
      !selCard ||
      selCard.kind !== "market" ||
      selCard.tier !== tier ||
      selCard.slot !== slot
    )
      return null;
    return (
      <div className="animate-deal absolute inset-x-2 bottom-2 z-20 flex flex-col gap-1">
        <OverlayButton
          primary
          icon="toll"
          label="Buy"
          disabled={!legal.has(`buy:${tier}:${slot}`)}
          onClick={() => act({ type: "buy", tier, slot })}
        />
        <OverlayButton
          icon="bookmark_add"
          label="Reserve"
          disabled={!legal.has(`reserve:${tier}:${slot}`)}
          onClick={() => act({ type: "reserve", tier, slot })}
        />
      </div>
    );
  };
  const deckOverlay = (tier: number) => {
    if (!selCard || selCard.kind !== "deck" || selCard.tier !== tier)
      return null;
    return (
      <div className="animate-deal absolute inset-x-2 bottom-2 z-20">
        <OverlayButton
          icon="visibility_off"
          label="Blind reserve"
          disabled={!legal.has(`reserve_deck:${tier}`)}
          onClick={() => act({ type: "reserve_deck", tier })}
        />
      </div>
    );
  };

  const over = state.phase === "over";
  const discarding = humanTurn && state.phase === "discard";

  return (
    <div
      className="flex h-full flex-col [--center-w:calc(100vw-40px)] lg:[--center-w:calc(100vw-580px)] xl:[--center-w:calc(100vw-700px)]"
      style={{
        // Cards grow with the window's height, but never wider than the
        // centre column allows: one tier row is a deck + 4 cards, about
        // 3.8 card-heights wide plus gaps.
        ["--card-h" as string]:
          "clamp(64px, min(17.6vh, (var(--center-w) - 80px) / 3.8), 205px)",
        ["--noble-s" as string]: "calc(var(--card-h) * 0.674)",
      }}
      onClick={() => setSelCard(null)}
    >
      {layer}

      {/* header */}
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
        <div className="flex items-center gap-3 font-display text-sm tracking-widest text-gold-100">
          TURN {state.round}
          {state.final_round && !over && (
            <span className="rounded-full bg-rose-500/20 px-3 py-0.5 text-xs text-rose-200 ring-1 ring-rose-400/50">
              FINAL ROUND
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => start(seats)}>
            Rematch
          </button>
          <button className="btn-ghost" onClick={() => newTable()}>
            New table
          </button>
        </div>
      </header>

      {error && (
        <div className="mx-6 mt-3 rounded-xl border border-rose-400/40 bg-rose-950/50 px-4 py-2 text-sm text-rose-100">
          {error}{" "}
          <button className="underline" onClick={() => setError(null)}>
            dismiss
          </button>
        </div>
      )}

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-[220px_minmax(0,1fr)_280px] lg:overflow-visible xl:grid-cols-[280px_minmax(0,1fr)_340px]">
        {/* players */}
        <aside className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] content-start gap-3 lg:flex lg:min-h-0 lg:flex-col lg:overflow-y-auto">
          {state.players.map((p, i) => (
            <PlayerPanel
              key={i}
              index={i}
              player={p}
              name={names[i]}
              kind={view.seats[i]}
              active={!over && state.current === i}
              thinking={
                !over && state.current === i && view.seats[i] !== "human"
              }
              winner={over && state.winners.includes(i)}
              compact
            />
          ))}
        </aside>

        {/* board + hand */}
        <section className="flex flex-col items-center justify-between gap-4 lg:min-h-0">
          <Board
            className="flex-1 lg:min-h-0"
            state={state}
            legal={humanTurn ? legal : undefined}
            hintKey={hintKey}
            selected={
              selCard?.kind === "market"
                ? `${selCard.tier}:${selCard.slot}`
                : null
            }
            focusPlayer={me}
            onCardClick={
              canPick
                ? (tier, slot) => {
                    setSel([]);
                    setSelCard((s) =>
                      s?.kind === "market" && s.tier === tier && s.slot === slot
                        ? null
                        : { kind: "market", tier, slot },
                    );
                  }
                : undefined
            }
            onDeckClick={
              canPick
                ? (tier) =>
                    setSelCard((s) =>
                      s?.kind === "deck" && s.tier === tier
                        ? null
                        : { kind: "deck", tier },
                    )
                : undefined
            }
            onCardDragStart={
              canPick
                ? (tier, slot) => {
                    setSel([]);
                    setSelCard(null);
                    setDrag({ tier, slot });
                  }
                : undefined
            }
            onDeckDragStart={
              canPick
                ? (tier) => {
                    setSel([]);
                    setSelCard(null);
                    setDrag({ tier, slot: null });
                  }
                : undefined
            }
            onCardDragEnd={() => {
              setDrag(null);
              setDropSide(null);
            }}
            cardOverlay={marketOverlay}
            deckOverlay={deckOverlay}
          />

          {/* hand */}
          <div
            className="panel relative flex w-full max-w-[980px] items-center gap-6 px-5 py-3"
            onClick={(e) => e.stopPropagation()}
            ref={handRef}
            onDragOver={onHandDragOver}
            onDragLeave={onHandDragLeave}
            onDrop={onHandDrop}
          >
            {dragOutcome && (
              <div className="pointer-events-none absolute inset-0 z-30 flex overflow-hidden rounded-[inherit] font-display text-sm font-bold tracking-widest uppercase backdrop-blur-[2px]">
                {split ? (
                  <>
                    <DropZone
                      icon="toll"
                      label="Buy"
                      enabled
                      active={dropSide === "buy"}
                      className="border-r border-gold-400/30"
                    />
                    <DropZone
                      icon={canReserve ? "bookmark_add" : "block"}
                      label={canReserve ? "Reserve" : "Can't reserve"}
                      enabled={canReserve}
                      active={dropSide === "reserve"}
                    />
                  </>
                ) : canReserve ? (
                  <DropZone
                    icon={blind ? "visibility_off" : "bookmark_add"}
                    label={blind ? "Drop to blind reserve" : "Drop to reserve"}
                    enabled
                    active={dropSide === "reserve"}
                  />
                ) : (
                  <DropZone
                    icon="block"
                    label={blind ? "Can't reserve" : "Can't take this card"}
                    enabled={false}
                    active={false}
                  />
                )}
              </div>
            )}
            <div>
              <div className="mb-1.5 font-display text-xs tracking-widest text-gold-300">
                {names[meIdx].toUpperCase()}
                {discarding && (
                  <span className="ml-2 text-rose-300">
                    · RETURN {TOKENS.reduce((a, t) => a + me.tokens[t], 0) - 10}{" "}
                    TOKEN(S)
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                {TOKENS.map((t) => (
                  <button
                    key={t}
                    data-fly={`hand-token:${t}`}
                    disabled={!discarding || !me.tokens[t]}
                    onClick={() => act({ type: "discard", gem: t })}
                    className={`rounded-full transition ${discarding && me.tokens[t] ? "cursor-pointer ring-2 ring-rose-400/70 hover:-translate-y-1" : "cursor-default"}`}
                  >
                    <Token
                      token={t}
                      size={38}
                      count={me.tokens[t]}
                      dim={!me.tokens[t]}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div className="h-14 w-px bg-gold-500/20" />
            <div
              // Fixed row height: reserved cards (and nobles) are taller
              // than the token row and spill over the panel's edges rather
              // than growing it.
              className="flex h-14 flex-1 items-center gap-3"
              data-fly="hand-reserved"
            >
              <span className="font-display text-xs tracking-widest text-stone-400">
                RESERVED
              </span>
              {me.reserved.length === 0 && (
                <span className="font-serif text-stone-500 italic">
                  none yet
                </span>
              )}
              {me.reserved.map((c, i) => (
                <div
                  key={i}
                  className="relative"
                  data-fly={`hand-reserved:${i}`}
                >
                  <Card
                    card={c}
                    height="calc(var(--card-h) * 0.72)"
                    affordable={humanTurn && legal.has(`buy_reserved:${i}`)}
                    hint={hintKey === `buy_reserved:${i}`}
                    selected={
                      selCard?.kind === "reserved" && selCard.index === i
                    }
                    onClick={
                      canPick
                        ? () =>
                            setSelCard((s) =>
                              s?.kind === "reserved" && s.index === i
                                ? null
                                : { kind: "reserved", index: i },
                            )
                        : undefined
                    }
                  />
                  {selCard?.kind === "reserved" && selCard.index === i && (
                    <div className="absolute inset-x-1.5 bottom-1.5 z-20">
                      <OverlayButton
                        primary
                        icon="toll"
                        label="Buy"
                        disabled={!legal.has(`buy_reserved:${i}`)}
                        onClick={() => act({ type: "buy_reserved", index: i })}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
            {me.nobles.length > 0 && (
              <div className="flex h-14 items-center gap-2">
                {me.nobles.map((n) => (
                  <Noble
                    key={n.name}
                    noble={n}
                    size="calc(var(--card-h) * 0.5)"
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* bank, coach, log */}
        <aside
          className="grid gap-4 sm:grid-cols-2 lg:flex lg:min-h-0 lg:flex-col [&>*:last-child]:min-h-56 sm:[&>*:last-child]:col-span-2 lg:[&>*:last-child]:min-h-0"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="panel p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-sm font-bold tracking-widest text-gold-100">
                TREASURY
              </span>
              <div className="flex items-center gap-2">
                {(!humanTurn || discarding) && (
                  <span className="text-[11px] text-stone-400">
                    {humanTurn
                      ? "return tokens below"
                      : `${names[state.current]}'s turn`}
                  </span>
                )}
                <button
                  role="switch"
                  aria-checked={chipView === "row"}
                  aria-label="Show chips in a row"
                  title={
                    chipView === "stack"
                      ? "Show chips in a row"
                      : "Show stacked chips"
                  }
                  onClick={() =>
                    setChipView(chipView === "stack" ? "row" : "stack")
                  }
                  className="group relative flex cursor-pointer rounded-lg border border-stone-700/70 p-0.5 transition hover:border-gold-300/50"
                >
                  {/* the highlight slides under whichever view is on */}
                  <span
                    aria-hidden
                    className="absolute top-0.5 left-0.5 h-6 w-6 rounded-md bg-gold-500/20 transition-transform duration-200 ease-out"
                    style={{
                      transform:
                        chipView === "row" ? "translateX(24px)" : "none",
                    }}
                  />
                  {(
                    [
                      ["stack", "stacks"],
                      ["row", "view_column"],
                    ] as const
                  ).map(([v, icon]) => (
                    <span
                      key={v}
                      aria-hidden
                      className={`relative flex h-6 w-6 items-center justify-center transition-colors duration-200 ${chipView === v ? "text-gold-200" : "text-stone-500 group-hover:text-stone-300"}`}
                    >
                      <span className="material-symbols-outlined text-base leading-none">
                        {icon}
                      </span>
                    </span>
                  ))}
                </button>
              </div>
            </div>
            <div key={chipView} className="grid grid-cols-6 items-end gap-1.5">
              {TOKENS.map((t, ti) => {
                const picked = sel.filter((x) => x === t).length;
                const clickable = t !== "gold" && canPick && state.bank[t] > 0;
                return (
                  <button
                    key={t}
                    data-fly={`bank:${t}`}
                    disabled={!clickable}
                    onClick={() => toggleGem(t as Gem)}
                    title={GEM_STYLE[t].label}
                    style={{ animationDelay: `${ti * 35}ms` }}
                    className={`animate-chip-view flex flex-col items-center gap-1 rounded-xl py-2 transition ${clickable ? "cursor-pointer hover:bg-gold-500/10" : "cursor-default"} ${picked ? "bg-gold-500/15 ring-1 ring-gold-300/70" : ""} ${hintGems.includes(t) ? "hint-glow" : ""}`}
                  >
                    {chipView === "stack" ? (
                      <ChipStack
                        token={t}
                        count={state.bank[t]}
                        picked={picked}
                        reserve={pileHeight}
                      />
                    ) : (
                      <Token
                        token={t}
                        size={40}
                        dim={!state.bank[t]}
                        className={picked ? "-translate-y-1" : ""}
                      />
                    )}
                    {chipView === "row" && (
                      <span className="text-xs font-semibold text-stone-300 tabular-nums">
                        {state.bank[t]}
                        {picked ? (
                          <span className="text-gold-300"> −{picked}</span>
                        ) : null}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                className="btn-gold flex-1"
                disabled={!pendingLegal || busy}
                onClick={() => pending && act(pending)}
              >
                {pending
                  ? pendingLegal
                    ? `Take ${sel.length} gem${sel.length > 1 ? "s" : ""}`
                    : sel.length < 3 && !(sel.length === 2 && sel[0] === sel[1])
                      ? "Pick more…"
                      : "Not allowed"
                  : "Take gems"}
              </button>
              {sel.length > 0 && (
                <button className="btn-ghost" onClick={() => setSel([])}>
                  Clear
                </button>
              )}
            </div>
            {GEMS.every((g) => !state.bank[g]) &&
              humanTurn &&
              legal.has("pass") && (
                <button
                  className="btn-ghost mt-2 w-full"
                  onClick={() => act({ type: "pass" })}
                >
                  No moves — pass
                </button>
              )}
          </div>

          <CoachPanel
            advice={humanTurn ? liveAdvice : null}
            loading={humanTurn && state.phase === "play" && !liveAdvice}
            idle={!humanTurn || state.phase !== "play"}
            enabled={coachOn}
            onToggle={() => setCoachOn((c) => !c)}
            onHover={setHoverKey}
            onPlay={playKey}
          />
          <GameLog log={view.log} names={names} />
        </aside>
      </main>

      {over && showResult && (
        <GameOver
          state={state}
          seats={view.seats}
          names={names}
          stats={stats}
          onRematch={() => start(seats)}
          onNewTable={() => newTable()}
          onClose={() => setShowResult(false)}
        />
      )}
    </div>
  );
}
