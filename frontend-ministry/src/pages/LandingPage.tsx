import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  cardArt,
  nobleArt,
  GEM_STYLE,
  type Gem,
  type Token as TokenType,
} from "@/lib/splendor";
import Token from "@/components/game/Token";

const FAN: { engine: Gem; tier: number; r: number }[] = [
  { engine: "ruby", tier: 3, r: -14 },
  { engine: "sapphire", tier: 2, r: -5 },
  { engine: "emerald", tier: 1, r: 5 },
  { engine: "diamond", tier: 3, r: 14 },
];

const CHIP_TOKENS = [
  "ruby",
  "sapphire",
  "emerald",
  "diamond",
  "onyx",
  "gold",
  "emerald",
  "ruby",
] as const;
// Positions hug the edges so chips never sit on top of the content.
const CHIP_SPOTS: [number, number][] = [
  [4, 20],
  [91, 24],
  [8, 52],
  [87, 56],
  [3, 82],
  [92, 86],
  [16, 8],
  [80, 7],
];

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

const sign = () => (Math.random() < 0.5 ? -1 : 1);

function makeChips() {
  return CHIP_TOKENS.map((token, i) => {
    // random tumble axis, normalised enough for rotate3d
    const ax = rand(-1, 1);
    const ay = rand(-1, 1);
    const az = rand(0.2, 1);
    const spin = rand(18, 40); // seconds per full tumble
    const drift = rand(16, 30); // seconds per drift loop
    return {
      token,
      left: CHIP_SPOTS[i][0],
      top: CHIP_SPOTS[i][1],
      size: Math.round(rand(36, 64)),
      depth: rand(10, 40), // parallax strength in px
      axis: `${ax.toFixed(2)}, ${ay.toFixed(2)}, ${az.toFixed(2)}`,
      spin,
      spinDir: sign() > 0 ? "normal" : "reverse",
      spinDelay: -rand(0, spin), // start mid-tumble so every load differs
      drift,
      driftDelay: -rand(0, drift),
      path: [0, 1, 2].map(() => [rand(-28, 28), rand(-28, 28), rand(-60, 60)]),
    };
  });
}

/** A poker chip with real thickness: two faces and a striped edge in 3D. */
function SpaceChip({ token, size }: { token: TokenType; size: number }) {
  const s = GEM_STYLE[token];
  const thickness = Math.max(5, Math.round(size * 0.14));
  const layers = Array.from({ length: thickness }, (_, i) => i);
  return (
    <div
      className="relative"
      style={{ width: size, height: size, transformStyle: "preserve-3d" }}
    >
      {layers.map((i) => {
        const z = i - (thickness - 1) / 2;
        const shade = 0.55 + 0.35 * (i / (thickness - 1)); // lit from the front
        return (
          <div
            key={i}
            className="absolute inset-0 rounded-full"
            style={{
              transform: `translateZ(${z}px)`,
              background: `repeating-conic-gradient(${s.fill} 0deg 22deg, #f3ead4 22deg 30deg)`,
              filter: `brightness(${shade.toFixed(2)})`,
              boxShadow: `0 0 0 1px ${s.ring} inset`,
            }}
          />
        );
      })}
      <div
        className="absolute inset-0"
        style={{
          transform: `translateZ(${thickness / 2 + 0.5}px)`,
          backfaceVisibility: "hidden",
        }}
      >
        <Token token={token} size={size} />
      </div>
      <div
        className="absolute inset-0"
        style={{
          transform: `translateZ(${-thickness / 2 - 0.5}px) rotateY(180deg)`,
          backfaceVisibility: "hidden",
        }}
      >
        <Token token={token} size={size} />
      </div>
    </div>
  );
}

// A clicked chip gets knocked away from the click and set spinning, then
// space friction and a soft tether ease it back to where it was floating.
type Kick = {
  el: HTMLDivElement | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number; // degrees, about `axis`
  vs: number;
  axis: string;
};
const KICK_SPEED = 900; // px/s handed to a chip by one click
const KICK_SPIN = 900; // deg/s
const DRAG = 1.6; // velocity decay per second (exponential)
const TETHER = 6; // spring pulling the chip home
const SPIN_DRAG = 1.1;

export default function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const sparkRef = useRef<HTMLDivElement>(null);
  const [chips] = useState(makeChips);
  const kicks = useRef<Kick[]>(
    chips.map(() => ({
      el: null,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      vs: 0,
      axis: "0, 0, 1",
    })),
  );
  const kickFrame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(kickFrame.current), []);

  const stepKicks = (last: number) => (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    const decay = Math.exp(-DRAG * dt);
    const spinDecay = Math.exp(-SPIN_DRAG * dt);
    let moving = false;
    for (const k of kicks.current) {
      k.vx = (k.vx - k.x * TETHER * dt) * decay;
      k.vy = (k.vy - k.y * TETHER * dt) * decay;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.vs *= spinDecay;
      k.spin = (k.spin + k.vs * dt) % 360;
      const still =
        Math.abs(k.x) + Math.abs(k.y) < 0.3 &&
        Math.abs(k.vx) + Math.abs(k.vy) < 2 &&
        Math.abs(k.vs) < 2;
      if (still) {
        k.x = k.y = k.vx = k.vy = k.vs = 0;
      } else {
        moving = true;
      }
      if (k.el)
        k.el.style.transform = `translate3d(${k.x.toFixed(1)}px, ${k.y.toFixed(1)}px, 0) rotate3d(${k.axis}, ${k.spin.toFixed(1)}deg)`;
    }
    kickFrame.current = moving ? requestAnimationFrame(stepKicks(now)) : 0;
  };

  const kickChip = (i: number, e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const k = kicks.current[i];
    const r = e.currentTarget.getBoundingClientRect();
    let dx = r.left + r.width / 2 - e.clientX;
    let dy = r.top + r.height / 2 - e.clientY;
    const len = Math.hypot(dx, dy);
    if (len < 2) {
      const a = Math.random() * Math.PI * 2;
      dx = Math.cos(a);
      dy = Math.sin(a);
    } else {
      dx /= len;
      dy /= len;
    }
    // an off-centre hit pushes harder sideways and spins harder
    const off = Math.min(1, len / (r.width / 2));
    k.vx += dx * KICK_SPEED * (0.7 + 0.3 * off);
    k.vy += dy * KICK_SPEED * (0.7 + 0.3 * off);
    // flip about the axis perpendicular to the push, like a struck coin
    k.axis = `${(-dy).toFixed(2)}, ${dx.toFixed(2)}, 0.3`;
    k.vs = KICK_SPIN * (0.5 + off) * sign();
    if (!kickFrame.current)
      kickFrame.current = requestAnimationFrame(stepKicks(performance.now()));
  };

  // Cursor-driven effects: write CSS vars on the root (no React re-renders),
  // and drop a short-lived gold sparkle trail.
  useEffect(() => {
    const root = rootRef.current;
    const sparks = sparkRef.current;
    if (!root || !sparks) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let frame = 0;
    let lastSpark = 0;
    let px = 0;
    let py = 0;

    const apply = () => {
      frame = 0;
      const { width, height } = root.getBoundingClientRect();
      root.style.setProperty("--px", `${px}px`);
      root.style.setProperty("--py", `${py}px`);
      root.style.setProperty("--mx", ((px / width) * 2 - 1).toFixed(3));
      root.style.setProperty("--my", ((py / height) * 2 - 1).toFixed(3));
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const rect = root.getBoundingClientRect();
      px = e.clientX - rect.left;
      py = e.clientY - rect.top;
      root.style.setProperty("--spot", "1");
      if (!frame) frame = requestAnimationFrame(apply);

      if (reduced) return;
      const now = performance.now();
      if (now - lastSpark < 35) return;
      lastSpark = now;
      const s = document.createElement("span");
      s.className = "landing-spark";
      s.style.left = `${px}px`;
      s.style.top = `${py}px`;
      s.style.setProperty("--dx", `${rand(-24, 24)}px`);
      s.style.setProperty("--dy", `${rand(10, 40)}px`);
      s.style.setProperty("--s", rand(0.5, 1.2).toFixed(2));
      s.addEventListener("animationend", () => s.remove());
      sparks.appendChild(s);
    };

    const onLeave = () => {
      root.style.setProperty("--spot", "0");
      root.style.setProperty("--mx", "0");
      root.style.setProperty("--my", "0");
    };

    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="landing relative h-dvh overflow-hidden"
      style={{ "--mx": 0, "--my": 0, "--spot": 0 } as CSSProperties}
    >
      {/* faint shafts of light falling from above */}
      <div className="landing-rays pointer-events-none absolute" aria-hidden />

      {/* cursor spotlight */}
      <div className="landing-spotlight pointer-events-none absolute inset-0" />

      {/* chips adrift in zero gravity, with parallax */}
      <div className="pointer-events-none absolute inset-0 opacity-85 [perspective:900px]">
        {chips.map((c, i) => (
          <div
            key={i}
            className="landing-parallax absolute"
            style={
              {
                left: `${c.left}%`,
                top: `${c.top}%`,
                "--depth": `${c.depth}px`,
                transformStyle: "preserve-3d",
              } as CSSProperties
            }
          >
            <div
              ref={(el) => {
                kicks.current[i].el = el;
              }}
              onPointerDown={(e) => kickChip(i, e)}
              className="pointer-events-auto cursor-pointer"
              style={{ transformStyle: "preserve-3d" }}
            >
              <div
                className="landing-rise"
                style={{
                  animationDelay: `${0.6 + i * 0.08}s`,
                  transformStyle: "preserve-3d",
                }}
              >
                <div
                  className="landing-drift"
                  style={
                    {
                      animationDuration: `${c.drift}s`,
                      animationDelay: `${c.driftDelay}s`,
                      "--p1": `${c.path[0][0]}px, ${c.path[0][1]}px, ${c.path[0][2]}px`,
                      "--p2": `${c.path[1][0]}px, ${c.path[1][1]}px, ${c.path[1][2]}px`,
                      "--p3": `${c.path[2][0]}px, ${c.path[2][1]}px, ${c.path[2][2]}px`,
                    } as CSSProperties
                  }
                >
                  <div
                    className="landing-tumble"
                    style={
                      {
                        "--axis": c.axis,
                        animationDuration: `${c.spin}s`,
                        animationDelay: `${c.spinDelay}s`,
                        animationDirection: c.spinDir,
                      } as CSSProperties
                    }
                  >
                    <SpaceChip token={c.token} size={c.size} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* sparkle trail layer */}
      <div
        ref={sparkRef}
        className="pointer-events-none absolute inset-0 z-20"
      />

      <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-6xl flex-col [&>*]:pointer-events-auto items-center justify-center gap-[clamp(0.6rem,2.6vh,2rem)] px-6 py-[clamp(0.75rem,3vh,2.5rem)]">
        <div className="landing-rise flex items-center gap-3 font-display whitespace-nowrap text-[clamp(0.6rem,min(1.6vh,3vw),0.875rem)] tracking-[0.5em] text-gold-300">
          <span className="hidden h-px w-12 bg-gold-500/50 sm:block" /> AN AI
          THAT TEACHES YOU{" "}
          <span className="hidden h-px w-12 bg-gold-500/50 sm:block" />
        </div>
        <h1
          className="landing-rise pointer-events-none -mt-[clamp(0.2rem,1vh,0.75rem)] text-center font-display text-[min(10vh,9.5vw,6rem)] leading-none font-black tracking-[0.12em] gold-text"
          style={{ animationDelay: "0.08s" }}
        >
          SPLENDOR·AI
        </h1>
        <p
          className="landing-rise max-w-2xl text-center font-serif text-[clamp(1rem,2.6vh,1.5rem)] leading-snug text-stone-300 italic"
          style={{ animationDelay: "0.16s" }}
        >
          Trade gems, build your engine, and win over the nobles, with an AI
          coach that tells you how you could have played better.
        </p>

        {/* card fan: dealt in, then tilts toward the cursor. Nobles sit
            outside the tilting layer so they stay still and on top. */}
        <div
          className="relative"
          style={
            { "--ch": "clamp(6rem, min(38vh, 36vw), 20rem)" } as CSSProperties
          }
        >
          <div className="landing-fan flex items-end justify-center pt-[4vh]">
            {FAN.map((c, i) => (
              <div
                key={i}
                className="landing-deal"
                style={
                  {
                    "--final": `rotate(${c.r}deg) translateY(calc(var(--ch) * ${(Math.abs(c.r) * 0.006).toFixed(3)}))`,
                    "--from-x": `${(1.5 - i) * 60}%`,
                    animationDelay: `${0.35 + i * 0.12}s`,
                    margin: "0 calc(var(--ch) * -0.09)",
                    zIndex: i,
                  } as CSSProperties
                }
              >
                <Link
                  to="/gallery"
                  aria-label="Open the card gallery"
                  className="relative block cursor-pointer overflow-hidden rounded-2xl shadow-[0_30px_60px_-15px_rgba(0,0,0,.9)] ring-1 ring-gold-500/40 transition duration-500 hover:-translate-y-6 hover:ring-gold-300 focus-visible:-translate-y-6 focus-visible:ring-2 focus-visible:ring-gold-300 focus-visible:outline-none"
                  style={{
                    height: "var(--ch)",
                    width: "calc(var(--ch) * 0.75)",
                  }}
                >
                  <img
                    src={cardArt(c)}
                    alt=""
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                  <div className="landing-glare pointer-events-none absolute inset-0 rounded-2xl" />
                </Link>
              </div>
            ))}
          </div>
          <img
            src={nobleArt("isabella")}
            alt=""
            draggable={false}
            className="landing-noble absolute top-0 z-20 right-[calc(var(--ch)*-0.6)] hidden aspect-square w-[calc(var(--ch)*0.55)] rounded-xl object-cover shadow-2xl ring-1 ring-gold-500/40 lg:block"
            style={
              {
                "--final": "rotate(12deg)",
                animationDelay: "0.95s",
              } as CSSProperties
            }
          />
          <img
            src={nobleArt("magellan")}
            alt=""
            draggable={false}
            className="landing-noble absolute top-[2vh] z-20 left-[calc(var(--ch)*-0.55)] hidden aspect-square w-[calc(var(--ch)*0.5)] rounded-xl object-cover shadow-2xl ring-1 ring-gold-500/40 lg:block"
            style={
              {
                "--final": "rotate(-12deg)",
                animationDelay: "1.05s",
              } as CSSProperties
            }
          />
        </div>

        <div
          className="landing-rise mt-[clamp(0.25rem,2vh,1.5rem)] flex flex-wrap justify-center gap-3"
          style={{ animationDelay: "0.9s" }}
        >
          <Link
            to="/play"
            className="btn-gold px-10 py-[clamp(0.6rem,1.6vh,1rem)] text-base"
          >
            Play now
          </Link>
          <Link
            to="/arena"
            className="btn-ghost px-7 py-[clamp(0.6rem,1.6vh,1rem)] font-display tracking-widest uppercase"
          >
            Watch bots fight
          </Link>
          <Link
            to="/gallery"
            className="btn-ghost px-7 py-[clamp(0.6rem,1.6vh,1rem)] font-display tracking-widest uppercase"
          >
            Card gallery
          </Link>
        </div>
      </div>
    </div>
  );
}
