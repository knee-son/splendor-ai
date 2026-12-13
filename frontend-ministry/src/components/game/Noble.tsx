import {
  GEMS,
  NOBLE_TITLES,
  nobleArt,
  type Noble as NobleType,
} from "@/lib/splendor";
import { CostPip } from "./Token";

export default function Noble({
  noble,
  size = "var(--noble-s)",
  near,
  className = "",
}: {
  noble: NobleType;
  size?: number | string;
  near?: number;
  className?: string;
}) {
  return (
    <div
      title={NOBLE_TITLES[noble.name] ?? noble.name}
      style={{ width: size, height: size }}
      className={`group relative shrink-0 overflow-hidden rounded-lg ring-1 ring-gold-500/40 shadow-[0_8px_18px_-8px_rgba(0,0,0,.9)] [container-type:size] ${className}`}
    >
      <img
        src={nobleArt(noble.name)}
        alt={noble.name}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-y-0 left-0 flex w-[30%] flex-col items-center justify-between bg-gradient-to-r from-[#f6ecd2]/95 to-[#e6d6ae]/80 py-[6%]">
        <span
          className="font-display leading-none font-black text-stone-900"
          style={{ fontSize: "20cqh" }}
        >
          {noble.prestige}
        </span>
        <div className="flex flex-col gap-[3cqh]">
          {GEMS.filter((g) => noble.cost[g]).map((g) => (
            <CostPip key={g} gem={g} n={noble.cost[g]} size="17cqh" square />
          ))}
        </div>
      </div>
      {near !== undefined && near > 0 && (
        <div className="absolute inset-x-0 bottom-0 h-[6%] bg-black/50">
          <div
            className="h-full bg-gold-300"
            style={{ width: `${near * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
