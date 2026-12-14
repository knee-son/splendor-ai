import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

// Touch fallback for HTML drag and drop, which mobile browsers mostly don't
// fire for touch. A drag source (useTouchDrag) floats a copy of itself under
// the finger and broadcasts where it is; drop targets (useTouchDrop) listen
// and hit-test that point against themselves.

const EVENT = "touchdrag";
const SLOP = 8; // px a finger may wander before a press counts as a scroll

interface TouchDragDetail {
  x: number;
  y: number;
  drop: boolean;
}

/**
 * Lets a touch drag the element. With a hold delay the drag starts after the
 * finger rests that long (moving sooner scrolls the page as usual); with 0 it
 * starts on the first move, so pair it with `touch-action: none`.
 */
export function useTouchDrag(
  handlers: { onStart: () => void; onEnd?: () => void } | undefined,
  delay = 250,
) {
  const h = useRef(handlers);
  useLayoutEffect(() => {
    h.current = handlers;
  });
  const stop = useRef<(() => void) | null>(null);
  const active = useRef(false);
  useEffect(() => () => stop.current?.(), []);

  const onTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (!h.current || e.touches.length !== 1) return;
    stop.current?.();
    const el = e.currentTarget;
    const { identifier: id, clientX: sx, clientY: sy } = e.touches[0];
    let x = sx;
    let y = sy;
    let ghost: HTMLElement | null = null;
    let gx = 0;
    let gy = 0;

    const send = (drop: boolean) =>
      window.dispatchEvent(
        new CustomEvent<TouchDragDetail>(EVENT, { detail: { x, y, drop } }),
      );
    const place = () => {
      if (ghost) ghost.style.transform = `translate(${x - gx}px, ${y - gy}px)`;
    };
    const begin = () => {
      const r = el.getBoundingClientRect();
      // keep the spot you grabbed under your finger
      gx = sx - r.left;
      gy = sy - r.top;
      ghost = el.cloneNode(true) as HTMLElement;
      ghost.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
      ghost.removeAttribute("id");
      Object.assign(ghost.style, {
        position: "fixed",
        left: "0",
        top: "0",
        width: `${r.width}px`,
        height: `${r.height}px`,
        margin: "0",
        zIndex: "1000",
        pointerEvents: "none",
        opacity: "0.9",
        transition: "none",
        scale: "1.05",
        transformOrigin: `${gx}px ${gy}px`,
        filter: "drop-shadow(0 16px 24px rgba(0,0,0,.6))",
      });
      document.body.appendChild(ghost);
      place();
      active.current = true;
      navigator.vibrate?.(10);
      h.current?.onStart();
      send(false);
    };

    const ours = (ev: TouchEvent) =>
      Array.from(ev.changedTouches).find((t) => t.identifier === id);
    const move = (ev: TouchEvent) => {
      const t = ours(ev);
      if (!t) return;
      x = t.clientX;
      y = t.clientY;
      if (!ghost) {
        if (Math.hypot(x - sx, y - sy) <= SLOP) return;
        if (delay > 0) return end();
        begin();
      }
      ev.preventDefault(); // no scrolling while dragging
      place();
      send(false);
    };
    const up = (ev: TouchEvent) => {
      if (!ours(ev)) return;
      if (ghost) {
        ev.preventDefault(); // no click after a drag
        if (ev.type === "touchend") send(true);
      }
      end();
    };
    // a long press would otherwise open the context menu mid-drag
    const menu = (ev: Event) => ev.preventDefault();

    const timer = delay > 0 ? window.setTimeout(begin, delay) : 0;
    const opts = { passive: false } as const;
    document.addEventListener("touchmove", move, opts);
    document.addEventListener("touchend", up, opts);
    document.addEventListener("touchcancel", up, opts);
    document.addEventListener("contextmenu", menu);

    function end() {
      clearTimeout(timer);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", up);
      document.removeEventListener("contextmenu", menu);
      stop.current = null;
      active.current = false;
      if (ghost) {
        ghost.remove();
        ghost = null;
        h.current?.onEnd?.();
      }
    }
    stop.current = end;
  };

  return {
    onTouchStart,
    /** true while a touch drag is running: cancel native drags then */
    active: () => active.current,
  };
}

/**
 * Calls back with the finger's position while a touch drag is under way, and
 * once more with drop = true where it's let go.
 */
export function useTouchDrop(
  onDrag: (x: number, y: number, drop: boolean) => void,
) {
  const cb = useRef(onDrag);
  useLayoutEffect(() => {
    cb.current = onDrag;
  });
  useEffect(() => {
    const on = (e: Event) => {
      const { x, y, drop } = (e as CustomEvent<TouchDragDetail>).detail;
      cb.current(x, y, drop);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
}

/** whether a point lies inside an element */
export function hits(ref: RefObject<HTMLElement | null>, x: number, y: number) {
  const r = ref.current?.getBoundingClientRect();
  return !!r && x >= r.left && x < r.right && y >= r.top && y < r.bottom;
}
