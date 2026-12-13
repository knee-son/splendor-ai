import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Card from "@/components/game/Card";
import Noble from "@/components/game/Noble";
import NobleDetail from "@/components/game/NobleDetail";
import {
  GEMS,
  NOBLE_TITLES,
  api,
  type Card as CardType,
  type Gem,
  type Noble as NobleType,
} from "@/lib/splendor";

// .shimmer sets the background shorthand, so the base tint goes inline.
const SKELETON_BG = { backgroundColor: "rgba(255,255,255,.06)" };

export default function GalleryPage() {
  const [cards, setCards] = useState<CardType[]>([]);
  const [nobles, setNobles] = useState<NobleType[]>([]);
  const [gem, setGem] = useState<Gem | "all">("all");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [openNoble, setOpenNoble] = useState<NobleType | null>(null);

  useEffect(() => {
    Promise.all([api.cards(), api.nobles()])
      .then(([c, n]) => {
        setCards(
          c.map((x) => ({
            ...x,
            cost: Object.fromEntries(
              GEMS.map((g) => [g, x.cost[g] ?? 0]),
            ) as CardType["cost"],
          })),
        );
        setNobles(n);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const shown = cards.filter((c) => gem === "all" || c.engine === gem);

  return (
    <div
      className="mx-auto max-w-7xl px-8 py-8"
      style={{
        ["--card-h" as string]: "170px",
        ["--noble-s" as string]: "130px",
      }}
    >
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="flex items-center gap-1 text-sm text-stone-400 hover:text-gold-100"
        >
          <span className="material-symbols-outlined text-base">
            arrow_back
          </span>{" "}
          home
        </Link>
        <div className="flex gap-1 rounded-xl bg-white/[0.04] p-1">
          {(["all", ...GEMS] as const).map((g) => (
            <button
              key={g}
              onClick={() => setGem(g)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${gem === g ? "bg-gold-500/20 text-gold-100" : "text-stone-400 hover:text-stone-200"}`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <h1 className="mt-6 font-display text-5xl font-black tracking-[0.12em] gold-text">
        THE COLLECTION
      </h1>
      {error && (
        <p className="mt-4 text-rose-300">
          Couldn't load cards — is the backend running?
        </p>
      )}

      <h2 className="mt-10 font-display text-xl tracking-widest text-gold-100">
        NOBLES
      </h2>
      <div className="mt-4 flex flex-wrap gap-5">
        {loading &&
          Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="flex flex-col items-center">
              <div
                className="shimmer rounded-lg ring-1 ring-gold-500/10"
                style={{
                  ...SKELETON_BG,
                  width: "var(--noble-s)",
                  height: "var(--noble-s)",
                }}
              />
              <div
                className="shimmer mt-2 h-3 w-20 rounded"
                style={SKELETON_BG}
              />
            </div>
          ))}
        {nobles.map((n) => (
          <button
            key={n.name}
            onClick={() => setOpenNoble({ ...n, prestige: n.prestige ?? 3 })}
            className="cursor-pointer text-center transition hover:-translate-y-1"
          >
            <Noble noble={{ ...n, prestige: n.prestige ?? 3 }} />
            <div className="mt-1.5 font-serif text-sm text-stone-300 italic">
              {NOBLE_TITLES[n.name] ?? n.name}
            </div>
          </button>
        ))}
      </div>

      {[1, 2, 3].map((tier) => (
        <section key={tier}>
          <h2 className="mt-12 font-display text-xl tracking-widest text-gold-100">
            TIER {"I".repeat(tier)}{" "}
            <span className="text-sm text-stone-500">
              · {["", "mines", "prospectors", "establishments"][tier]}
            </span>
          </h2>
          <div className="mt-4 flex flex-wrap gap-4">
            {loading &&
              Array.from({ length: 7 }, (_, i) => (
                <div
                  key={i}
                  className="shimmer rounded-xl ring-1 ring-gold-500/10"
                  style={{
                    ...SKELETON_BG,
                    height: "var(--card-h)",
                    aspectRatio: "4 / 5.4",
                  }}
                />
              ))}
            {shown
              .filter((c) => c.tier === tier)
              .map((c) => (
                <Card key={c.id} card={c} />
              ))}
          </div>
        </section>
      ))}
      {openNoble && (
        <NobleDetail noble={openNoble} onClose={() => setOpenNoble(null)} />
      )}
    </div>
  );
}
