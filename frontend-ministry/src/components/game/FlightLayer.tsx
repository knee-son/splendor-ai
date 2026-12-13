import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FLIGHT_MS, type Flight } from "@/lib/flights";
import Card, { CardBack } from "./Card";
import Noble from "./Noble";
import Token from "./Token";

const TOKEN_PX = 32;
const EASING = "cubic-bezier(0.3, 0, 0.2, 1)";
const TIMEOUT_SLACK_MS = 200;
/** Cards (and backs) shrink to about this scale as they land. */
const CARD_END_SCALE = 0.35;

interface Copy {
  id: number;
  flight: Flight;
  /** Top-left and size of the copy, in viewport px. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Translation from the copy's centre to the target's centre. */
  dx: number;
  dy: number;
  scale: number;
  /** Called once when this copy's animation ends. */
  land: () => void;
}

const noop = () => {};

function findFly(key: string): Element | null {
  return document.querySelector(`[data-fly="${CSS.escape(key)}"]`);
}

/**
 * Only single-piece sources are hidden while their copy flies. Stacks and
 * containers (bank, deck, hand token stacks, opponent panels and token rows)
 * stay visible, since one piece leaving doesn't empty them.
 */
function hidesSource(key: string): boolean {
  return (
    key.startsWith("slot:") ||
    key.startsWith("hand-reserved:") ||
    key.startsWith("noble:")
  );
}

function fitScale(from: DOMRect, to: DOMRect, fallback: number): number {
  const s = Math.min(to.width / from.width, to.height / from.height);
  return Number.isFinite(s) && s > 0 ? Math.min(s, 1) : fallback;
}

function measure(f: Flight, id: number): Copy | null {
  const fromEl = findFly(f.from);
  const toEl = findFly(f.to);
  if (!fromEl || !toEl) return null;
  const from = fromEl.getBoundingClientRect();
  const to = toEl.getBoundingClientRect();

  let x = from.left;
  let y = from.top;
  let w = from.width;
  let h = from.height;
  let scale: number;
  if (f.kind === "token") {
    w = h = TOKEN_PX;
    x = from.left + from.width / 2 - TOKEN_PX / 2;
    y = from.top + from.height / 2 - TOKEN_PX / 2;
    scale = fitScale(new DOMRect(x, y, w, h), to, 1);
  } else if (f.kind === "noble") {
    scale = fitScale(from, to, 0.5);
  } else {
    scale = CARD_END_SCALE;
  }

  // A zero-width target (an empty row) is aimed at its left edge, which is
  // also its centre.
  const tx = to.left + to.width / 2;
  const ty = to.top + to.height / 2;
  return {
    id,
    flight: f,
    x,
    y,
    w,
    h,
    dx: tx - (x + w / 2),
    dy: ty - (y + h / 2),
    scale,
    land: noop,
  };
}

function keyframes(c: Copy): Keyframe[] {
  const lift = 40 + 0.15 * Math.hypot(c.dx, c.dy);
  const midScale = (1 + c.scale) / 2 + 0.08;
  const fades = c.flight.kind === "card" || c.flight.kind === "back";
  return [
    { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
    {
      offset: 0.5,
      transform: `translate(${c.dx / 2}px, ${c.dy / 2 - lift}px) scale(${midScale})`,
      opacity: 1,
    },
    ...(fades
      ? [
          {
            offset: 0.8,
            transform: `translate(${c.dx * 0.86}px, ${c.dy * 0.86 - lift * 0.4}px) scale(${c.scale + (1 - c.scale) * 0.15})`,
            opacity: 1,
          },
        ]
      : []),
    {
      transform: `translate(${c.dx}px, ${c.dy}px) scale(${c.scale})`,
      opacity: fades ? 0 : 1,
    },
  ];
}

function renderPiece(c: Copy): React.ReactNode {
  const f = c.flight;
  switch (f.kind) {
    case "card":
      return <Card card={f.card} height={c.h} />;
    case "back":
      return <CardBack tier={f.tier} height={c.h} />;
    case "noble":
      return <Noble noble={f.noble} size={c.w} />;
    case "token":
      return <Token token={f.token} size={TOKEN_PX} />;
  }
}

/**
 * Flies copies of pieces between `data-fly` elements. Render `layer` once;
 * `run(flights)` resolves when every copy has landed (or a timeout passes)
 * with a `restore()` that unhides the sources and clears the copies. Call it
 * after committing the new view.
 */
export function useFlights(): {
  layer: React.ReactNode;
  run(flights: Flight[]): Promise<() => void>;
  cancel(): void;
} {
  const [copies, setCopies] = useState<Copy[]>([]);
  const started = useRef(new Set<number>());
  const restoreRef = useRef<() => void>(noop);
  const nextId = useRef(0);

  const run = useCallback((flights: Flight[]): Promise<() => void> => {
    restoreRef.current();
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced || flights.length === 0) return Promise.resolve(noop);

    const list = flights
      .map((f) => measure(f, nextId.current++))
      .filter((c): c is Copy => c !== null);
    if (list.length === 0) return Promise.resolve(noop);

    const hidden = new Map<HTMLElement, string>();
    for (const c of list) {
      if (!hidesSource(c.flight.from)) continue;
      const el = findFly(c.flight.from);
      if (el instanceof HTMLElement && !hidden.has(el)) {
        hidden.set(el, el.style.visibility);
        el.style.visibility = "hidden";
      }
    }

    let settle = noop;
    let done = false;
    const restore = () => {
      if (done) return;
      done = true;
      for (const [el, v] of hidden) el.style.visibility = v;
      hidden.clear();
      started.current.clear();
      setCopies([]);
      if (restoreRef.current === cancel) restoreRef.current = noop;
    };
    // Superseded by a newer run or unmounted: clean up and never hang.
    const cancel = () => {
      restore();
      settle();
    };
    restoreRef.current = cancel;

    return new Promise<() => void>((resolve) => {
      let remaining = list.length;
      const maxDelay = Math.max(...list.map((c) => c.flight.delay));
      // finish may run again (timeout, oncancel, cancel); resolve and
      // clearTimeout are idempotent, so that is harmless.
      const finish = () => {
        clearTimeout(timer);
        resolve(restore);
      };
      settle = finish;
      const timer = setTimeout(finish, FLIGHT_MS + maxDelay + TIMEOUT_SLACK_MS);
      const land = () => {
        if (--remaining <= 0) finish();
      };
      // Flush now so the copies mount in the same frame the sources hide;
      // run is called from async code where React wouldn't flush sync.
      flushSync(() => setCopies(list.map((c) => ({ ...c, land }))));
    });
  }, []);

  // Drop any in-flight copies now (new game, leaving the table).
  const cancel = useCallback(() => restoreRef.current(), []);

  useEffect(() => () => restoreRef.current(), []);

  const start = useCallback((el: HTMLDivElement | null, c: Copy) => {
    if (!el || started.current.has(c.id)) return;
    started.current.add(c.id);
    const a = el.animate(keyframes(c), {
      duration: FLIGHT_MS,
      delay: c.flight.delay,
      easing: EASING,
      fill: "both",
    });
    a.onfinish = c.land;
    a.oncancel = c.land;
  }, []);

  const layer = (
    <div className="pointer-events-none fixed inset-0 z-40">
      {copies.map((c) => (
        <div
          key={c.id}
          ref={(el) => start(el, c)}
          className="absolute"
          style={{ left: c.x, top: c.y, width: c.w, height: c.h }}
        >
          {renderPiece(c)}
        </div>
      ))}
    </div>
  );

  return { layer, run, cancel };
}
