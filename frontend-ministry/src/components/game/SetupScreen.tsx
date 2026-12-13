import {
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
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
  const onDragOver = (e: DragEvent) => {
    if (!dragging) return;
    e.preventDefault();
    // offsetTop ignores transforms, so this is each row's resting spot
    const box = e.currentTarget as HTMLElement;
    const y = e.clientY - box.getBoundingClientRect().top + box.offsetTop;
    let to = 0;
    for (const s of order) {
      if (s === "you") continue;
      const el = rows.current.get(rowKey(s));
      if (el && y > el.offsetTop + el.offsetHeight / 2) to++;
    }
    if (to !== youAt) moveYou(to);
  };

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
        <div
          className="space-y-3"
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
                  onDragStart={(e) => {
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
                  className={`group/tip group relative flex cursor-grab items-center gap-3 rounded-xl bg-gold-500/10 px-4 py-3 ring-1 ring-gold-400/40 transition outline-none select-none hover:ring-gold-300/70 focus-visible:ring-2 focus-visible:ring-gold-300 active:cursor-grabbing ${dragging ? "opacity-60 ring-2 ring-gold-300" : ""}`}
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
                  <span className="font-display font-bold tracking-wider text-gold-100">
                    Seat {pos + 1} · You
                  </span>
                  <span className="ml-auto text-xs text-stone-400">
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
                className="flex items-center gap-3"
              >
                <div className="w-20">
                  <div className="font-display text-xs tracking-widest text-stone-400">
                    SEAT {pos + 1}
                  </div>
                  <div className="mt-0.5 text-[10px] leading-tight text-stone-500 italic">
                    choose difficulty
                  </div>
                </div>
                <div className="grid flex-1 grid-cols-[1fr_1fr_1fr_auto_1fr] items-stretch gap-2">
                  {CHOICES.flatMap((c) => [
                    ...(c === "human"
                      ? [
                          <div
                            key="sep"
                            aria-hidden
                            className="-my-1 flex w-7 flex-col items-center self-stretch"
                          >
                            <div className="w-px flex-1 bg-gradient-to-b from-transparent to-gold-400/80" />
                            <span className="py-0.5 font-serif text-sm leading-none text-gold-300 italic">
                              or
                            </span>
                            <div className="w-px flex-1 bg-gradient-to-t from-transparent to-gold-400/80" />
                          </div>,
                        ]
                      : []),
                    <button
                      key={c}
                      onClick={() => setSeat(i, c)}
                      aria-describedby={`tip-${i}-${c}`}
                      className={`group/tip relative rounded-xl px-3 py-2.5 text-left transition ${k === c ? "bg-gold-500/15 ring-1 ring-gold-300" : "bg-white/[0.03] ring-1 ring-white/10 hover:ring-gold-500/40"}`}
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
                      <Tooltip id={`tip-${i}-${c}`}>
                        {SEAT_INFO[c].blurb}
                      </Tooltip>
                    </button>,
                  ])}
                </div>
                <button
                  disabled={opponents.length <= 1}
                  onClick={() => removeSeat(i)}
                  className="material-symbols-outlined rounded-lg p-1 text-stone-500 hover:text-rose-300 disabled:opacity-20"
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

// small gold-trimmed bubble shown above its `group/tip` parent on hover/focus
function Tooltip({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span
      id={id}
      role="tooltip"
      className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 translate-y-1 rounded-lg bg-velvet-950/95 px-2.5 py-1.5 text-center font-sans text-[11px] leading-snug whitespace-nowrap text-stone-200 opacity-0 shadow-lg ring-1 ring-gold-400/40 transition duration-150 group-hover/tip:translate-y-0 group-hover/tip:opacity-100 group-hover/tip:delay-300 group-focus-visible/tip:translate-y-0 group-focus-visible/tip:opacity-100"
    >
      {children}
      <span className="absolute top-full left-1/2 -mt-1 size-2 -translate-x-1/2 rotate-45 bg-velvet-950/95 ring-1 ring-gold-400/40 [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
    </span>
  );
}
