import { Link } from "react-router-dom";
import { cardArt, nobleArt, type Gem } from "@/lib/splendor";
import Token from "@/components/game/Token";

const FAN: { engine: Gem; tier: number; r: number }[] = [
  { engine: "ruby", tier: 3, r: -14 },
  { engine: "sapphire", tier: 2, r: -5 },
  { engine: "emerald", tier: 1, r: 5 },
  { engine: "diamond", tier: 3, r: 14 },
];

const FEATURES = [
  {
    icon: "psychology",
    title: "Play the Grandmaster",
    text: "A Monte Carlo search bot that simulates hundreds of futures before every move.",
  },
  {
    icon: "auto_awesome",
    title: "Get coached live",
    text: "See the AI's top moves and your win chance each turn. Hover a move to see it on the board.",
  },
  {
    icon: "query_stats",
    title: "Review your game",
    text: "After each game you get a grade, a win-chance chart, and your biggest mistake.",
  },
  {
    icon: "swords",
    title: "Watch the arena",
    text: "Run endless bot tournaments and watch the standings update live.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-full overflow-hidden">
      {/* floating decor */}
      <div className="pointer-events-none absolute inset-0 opacity-70">
        {(
          ["ruby", "sapphire", "emerald", "diamond", "onyx", "gold"] as const
        ).map((t, i) => (
          <div
            key={t}
            className="float-slow absolute"
            style={{
              left: `${[4, 90, 7, 86, 3, 92][i]}%`,
              top: `${[22, 26, 55, 60, 84, 88][i]}%`,
              animationDelay: `${i * 0.7}s`,
              ["--r" as string]: `${i * 20}deg`,
            }}
          >
            <Token token={t} size={42 + (i % 3) * 10} />
          </div>
        ))}
      </div>

      <div className="relative mx-auto flex max-w-6xl flex-col items-center px-8 pt-16 pb-20">
        <div className="flex items-center gap-3 font-display text-sm tracking-[0.5em] text-gold-300">
          <span className="h-px w-12 bg-gold-500/50" /> AN AI THAT TEACHES YOU{" "}
          <span className="h-px w-12 bg-gold-500/50" />
        </div>
        <h1 className="mt-5 text-center font-display text-7xl leading-none font-black tracking-[0.12em] gold-text md:text-8xl">
          SPLENDOR·AI
        </h1>
        <p className="mt-5 max-w-2xl text-center font-serif text-2xl text-stone-300 italic">
          Trade gems, build your engine, and win over the nobles, with an AI
          coach that tells you how you could have played better.
        </p>

        {/* card fan */}
        <div className="relative mt-12 flex h-72 items-end justify-center">
          {FAN.map((c, i) => (
            <div
              key={i}
              className="-mx-6 h-64 w-48 overflow-hidden rounded-2xl shadow-[0_30px_60px_-15px_rgba(0,0,0,.9)] ring-1 ring-gold-500/40 transition duration-500 hover:-translate-y-6"
              style={{
                transform: `rotate(${c.r}deg) translateY(${Math.abs(c.r) * 1.6}px)`,
              }}
            >
              <img
                src={cardArt(c)}
                alt=""
                className="h-full w-full object-cover"
              />
            </div>
          ))}
          <img
            src={nobleArt("isabella")}
            alt=""
            className="absolute -top-8 right-[-120px] hidden h-36 w-36 rotate-12 rounded-xl object-cover shadow-2xl ring-1 ring-gold-500/40 lg:block"
          />
          <img
            src={nobleArt("magellan")}
            alt=""
            className="absolute -top-4 left-[-120px] hidden h-32 w-32 -rotate-12 rounded-xl object-cover shadow-2xl ring-1 ring-gold-500/40 lg:block"
          />
        </div>

        <div className="mt-14 flex flex-wrap justify-center gap-4">
          <Link to="/play" className="btn-gold px-10 py-4 text-base">
            Play now
          </Link>
          <Link
            to="/arena"
            className="btn-ghost px-8 py-4 font-display tracking-widest uppercase"
          >
            Watch the arena
          </Link>
          <Link
            to="/gallery"
            className="btn-ghost px-8 py-4 font-display tracking-widest uppercase"
          >
            Card gallery
          </Link>
        </div>

        <div className="mt-20 grid w-full grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="panel p-5">
              <span className="material-symbols-outlined text-3xl text-gold-300">
                {f.icon}
              </span>
              <h3 className="mt-2 font-display text-base font-bold tracking-wider text-gold-100">
                {f.title}
              </h3>
              <p className="mt-1 font-serif text-[17px] leading-snug text-stone-300">
                {f.text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
