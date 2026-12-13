import { useEffect } from "react";

import {
  GEMS,
  NOBLE_LORE,
  NOBLE_TITLES,
  nobleArt,
  type Noble as NobleType,
} from "@/lib/splendor";
import { CostPip } from "./Token";

/** Full-size portrait, requirements and lore for one noble. */
export default function NobleDetail({
  noble,
  onClose,
}: {
  noble: NobleType;
  onClose: () => void;
}) {
  const lore = NOBLE_LORE[noble.name];
  const title = NOBLE_TITLES[noble.name] ?? noble.name;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="panel animate-deal relative flex max-h-full w-full max-w-3xl flex-col overflow-y-auto border-gold-400/40 sm:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-10 rounded-full bg-black/40 p-1 text-stone-300 hover:text-gold-100"
        >
          <span className="material-symbols-outlined block">close</span>
        </button>
        <img
          src={nobleArt(noble.name)}
          alt={title}
          draggable={false}
          className="aspect-square w-full object-cover sm:w-80 sm:shrink-0"
        />
        <div className="flex flex-col p-7">
          <div className="flex items-center gap-4">
            <div className="flex shrink-0 flex-col self-stretch overflow-hidden rounded-lg ring-1 ring-gold-500/40">
              <div className="flex flex-1 items-center justify-center px-5 py-2 font-display text-[51px] leading-none font-black text-gold-100">
                {noble.prestige}
              </div>
              <div className="border-t border-gold-500/40 px-3 py-1 text-center text-[10px] font-semibold tracking-[0.2em] text-gold-100 uppercase">
                prestige
              </div>
            </div>
            {/* right padding keeps long names clear of the close button */}
            <div className="pr-8">
              {lore && (
                <div className="text-xs tracking-[0.2em] text-gold-300/80 uppercase">
                  {lore.era}
                </div>
              )}
              <h2 className="mt-1 font-display text-3xl font-black gold-text">
                {title}
              </h2>
              {lore && (
                <div className="font-serif text-lg text-stone-300 italic">
                  {lore.epithet}
                </div>
              )}
            </div>
          </div>
          <div className="mt-4 text-xs tracking-[0.2em] text-gold-300/80 uppercase">
            Costs
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-300">
            {GEMS.filter((g) => noble.cost[g]).map((g) => (
              <li key={g} className="flex items-center gap-2">
                <CostPip gem={g} n={noble.cost[g]} size={22} square />
                <span>{g} engines</span>
              </li>
            ))}
          </ul>
          {lore && (
            <p className="mt-5 font-serif leading-relaxed text-stone-300">
              {lore.lore}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
