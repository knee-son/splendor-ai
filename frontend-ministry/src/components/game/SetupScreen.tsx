import { useLayoutEffect, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import Tooltip from "./Tooltip";
import { useTouchDrag, useTouchDrop } from "@/lib/touchDrag";
import { SEAT_INFO, type SeatKind } from "@/lib/splendor";

const CHOICES: SeatKind[] = ["random", "greedy", "mcts", "human"];
const ORDINALS = ["first", "second", "third", "fourth"];

interface Props {
  onStart: (seats: SeatKind[]) => void;
  error: string | null;
  loading?: boolean;
}

export default function SetupScreen({ onStart, error, loading }: Props) {
  const [opponents, setOpponents] = useState<SeatKind[]>(["random", "random"]);

  // where your seat sits among the others (0 = first to move)
  const [youAt, setYouAt] = useState(0);
  const [dragging, setDragging] = useState(false);

  const setSeat = (i: number, k: SeatKind) =>
    setOpponents((o) => o.map((x, j) => (j === i ? k : x)));

  const removeSeat = (i: number) => {
    setOpponents((o) => o.filter((_, j) => j !== i));
    // opponents ahead of you shift your seat up by one
    setYouAt((y) => (i < y ? y - 1 : y));
  };

  const moveYou = (to: number) =>
    setYouAt(Math.max(0, Math.min(opponents.length, to)));

  // full seating order: "you" or the index into opponents
  const order: ("you" | number)[] = opponents.map((_, i) => i);
  order.splice(youAt, 0, "you");
  const seats: SeatKind[] = order.map((s) =>
    s === "you" ? "human" : opponents[s],
  );
  const rowKey = (s: "you" | number) => (s === "you" ? "you" : `o${s}`);

  // FLIP: rows glide from their old spot to the new one; new rows fade in
  const rows = useRef(new Map<string, HTMLElement>());
  const rects = useRef(new Map<string, DOMRect>());
  const orderKey = order.map(rowKey).join(",");
  useLayoutEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const first = rects.current.size === 0;
    const next = new Map<string, DOMRect>();
    rows.current.forEach((el, key) => {
      el.getAnimations().forEach((a) => a.cancel());
      const r = el.getBoundingClientRect();
      next.set(key, r);
      if (reduce || first) return;
      const p = rects.current.get(key);
      if (!p) {
        el.animate(
          [
            { opacity: 0, transform: "translateY(-8px) scale(0.98)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" },
        );
        return;
      }
      const dy = p.top - r.top;
      if (Math.abs(dy) < 1) return;
      el.animate(
        [{ transform: `translateY(${dy}px)` }, { transform: "none" }],
        { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    });
    rects.current = next;
  }, [orderKey]);

  const bindRow = (key: string) => (el: HTMLElement | null) => {
    if (el) rows.current.set(key, el);
    else rows.current.delete(key);
  };

  // while dragging, place your seat by the cursor against the rows' resting
  // positions (not the animating ones) so rows don't flicker back and forth
  const list = useRef<HTMLDivElement>(null);
  const placeAt = (clientY: number) => {
    const box = list.current;
    if (!box) return;
    // offsetTop ignores transforms, so this is each row's resting spot
    const y = clientY - box.getBoundingClientRect().top + box.offsetTop;
    let to = 0;
    for (const s of order) {
      if (s === "you") continue;
      const el = rows.current.get(rowKey(s));
      if (el && y > el.offsetTop + el.offsetHeight / 2) to++;
    }
    if (to !== youAt) moveYou(to);
  };
  const onDragOver = (e: DragEvent) => {
    if (!dragging) return;
    e.preventDefault();
    placeAt(e.clientY);
  };

  // on touch, the row follows your finger as soon as you move it
  const touch = useTouchDrag(
    { onStart: () => setDragging(true), onEnd: () => setDragging(false) },
    0,
  );
  useTouchDrop((_, y) => {
    if (touch.active()) placeAt(y);
  });

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 overflow-x-clip px-3 py-6 sm:gap-8 sm:p-8">
      <Link
        to="/"
        className="flex items-center gap-1 font-serif text-base text-stone-400 hover:text-gold-100"
      >
        <span className="material-symbols-outlined text-base">arrow_back</span>{" "}
        back
      </Link>
      <div className="text-center">
        <h1 className="font-display text-3xl font-black tracking-[0.15em] gold-text sm:text-5xl">
          SET THE TABLE
        </h1>
        <p className="mt-2 font-serif text-lg text-stone-300 italic sm:text-xl">
          Choose who sits across from you.
        </p>
      </div>

      <div className="panel w-full max-w-4xl p-4 sm:p-6">
        <div
          ref={list}
          className="@container space-y-4 @3xl:space-y-3"
          onDragOver={onDragOver}
          onDrop={(e) => e.preventDefault()}
        >
          {order.map((s, pos) => {
            if (s === "you")
              return (
                <div
                  key="you"
                  ref={bindRow("you")}
                  draggable
                  tabIndex={0}
                  aria-label={`Your seat, seat ${pos + 1}. Drag or use arrow keys to move.`}
                  onTouchStart={touch.onTouchStart}
                  onDragStart={(e) => {
                    if (touch.active()) return e.preventDefault();
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", "you");
                    setDragging(true);
                  }}
                  onDragEnd={() => setDragging(false)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp") {
                      e.preventDefault();
                      moveYou(youAt - 1);
                    } else if (e.key === "ArrowDown") {
                      e.preventDefault();
                      moveYou(youAt + 1);
                    }
                  }}
                  aria-describedby="tip-you"
                  className={`group/tip group relative flex cursor-grab items-center gap-3 rounded-xl bg-gold-500/10 px-4 py-3 ring-1 ring-gold-400/40 touch-none transition outline-none select-none [-webkit-touch-callout:none] hover:ring-gold-300/70 focus-visible:ring-2 focus-visible:ring-gold-300 active:cursor-grabbing ${dragging ? "opacity-60 ring-2 ring-gold-300" : ""}`}
                >
                  <span className="material-symbols-outlined -ml-1 text-stone-500 transition group-hover:text-gold-300">
                    drag_indicator
                  </span>
                  {!dragging && (
                    <Tooltip id="tip-you">
                      Drag or use ↑ ↓ to change when you move
                    </Tooltip>
                  )}
                  <span className="material-symbols-outlined text-gold-300">
                    person
                  </span>
                  <span className="font-display font-bold tracking-wider whitespace-nowrap text-gold-100">
                    Seat {pos + 1} · You
                  </span>
                  <span className="ml-auto text-right font-serif text-sm text-stone-400 italic">
                    you move {ORDINALS[pos]}
                  </span>
                </div>
              );
            const i = s;
            const k = opponents[i];
            return (
              <div
                key={rowKey(i)}
                ref={bindRow(rowKey(i))}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 @3xl:flex-nowrap"
              >
                {/* narrow: label and ✕ share a header line, choices below;
                    wide: label | choices | ✕ on one line */}
                <div className="flex items-baseline gap-2 @3xl:block @3xl:w-20 @3xl:shrink-0">
                  <div className="font-display text-xs tracking-widest text-stone-400">
                    SEAT {pos + 1}
                  </div>
                  <div className="font-serif text-xs leading-tight text-stone-500 italic @3xl:mt-0.5">
                    choose difficulty
                  </div>
                </div>
                <div className="order-last grid w-full grid-cols-3 items-stretch gap-2 @2xl:grid-cols-[1fr_1fr_1fr_auto_1fr] @3xl:order-none @3xl:w-auto @3xl:min-w-0 @3xl:flex-1">
                  {CHOICES.flatMap((c) => [
                    ...(c === "human"
                      ? [
                          <div
                            key="sep"
                            aria-hidden
                            className="col-span-3 flex items-center gap-2 @2xl:col-span-1 @2xl:-my-1 @2xl:w-7 @2xl:flex-col @2xl:gap-0 @2xl:self-stretch"
                          >
                            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-gold-400/80 @2xl:h-auto @2xl:w-px @2xl:bg-gradient-to-b" />
                            <span className="py-0.5 font-serif text-sm leading-none text-gold-300 italic">
                              or
                            </span>
                            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-gold-400/80 @2xl:h-auto @2xl:w-px @2xl:bg-gradient-to-t" />
                          </div>,
                        ]
                      : []),
                    <button
                      key={c}
                      onClick={() => setSeat(i, c)}
                      aria-describedby={`tip-${i}-${c}`}
                      className={`group/tip relative min-w-0 rounded-xl px-1.5 py-2 text-left transition @md:px-3 @md:py-2.5 ${c === "human" ? "col-span-3 @2xl:col-span-1" : ""} ${k === c ? "bg-gold-500/15 ring-1 ring-gold-300" : "bg-white/[0.03] ring-1 ring-white/10 hover:ring-gold-500/40"}`}
                    >
                      <div
                        className={`flex items-center gap-1.5 ${c === "human" ? "justify-center @2xl:justify-start" : "flex-col gap-0.5 @md:flex-row @md:gap-1.5"}`}
                      >
                        <span
                          className={`material-symbols-outlined text-base ${k === c ? "text-gold-300" : "text-stone-400"}`}
                        >
                          {SEAT_INFO[c].icon}
                        </span>
                        <span className="font-display text-xs font-bold text-gold-100 @md:text-sm">
                          {SEAT_INFO[c].title}
                        </span>
                      </div>
                      <Tooltip id={`tip-${i}-${c}`}>
                        {SEAT_INFO[c].blurb}
                      </Tooltip>
                    </button>,
                  ])}
                </div>
                <button
                  disabled={opponents.length <= 1}
                  onClick={() => removeSeat(i)}
                  className="material-symbols-outlined ml-auto rounded-lg p-1 text-stone-500 hover:text-rose-300 disabled:opacity-20 @3xl:ml-0"
                  aria-label="remove seat"
                >
                  close
                </button>
              </div>
            );
          })}
        </div>
        {opponents.length < 3 && (
          <button
            className="btn-ghost mt-4 w-full"
            onClick={() => setOpponents((o) => [...o, "random"])}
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
        onClick={() => onStart(seats)}
      >
        {loading ? "Shuffling…" : "Deal the cards"}
      </button>
    </div>
  );
}
