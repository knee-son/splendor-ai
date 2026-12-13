import {
  GEMS,
  NOBLE_TITLES,
  nobleArt,
  type Noble as NobleType,
} from "@/lib/splendor";
import { CostPip } from "./Token";

// Fibre-and-fleck noise, tinted brown, for the parchment strip.
const PARCHMENT_GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'>
    <filter id='f'>
      <feTurbulence type='fractalNoise' baseFrequency='1.4 0.5' numOctaves='3' seed='7'/>
      <feColorMatrix values='0 0 0 0 0.45  0 0 0 0 0.32  0 0 0 0 0.15  0 0 0 0.9 -0.2'/>
    </filter>
    <rect width='100%' height='100%' filter='url(#f)'/>
  </svg>`,
)}")`;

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
      <div
        className="absolute inset-y-0 left-0 flex w-[30%] flex-col items-center justify-between py-[6%]"
        style={{
          background:
            "linear-gradient(180deg, rgba(246,236,210,.96) 0%, rgba(236,222,184,.9) 35%, rgba(230,214,174,.55) 65%, rgba(230,214,174,.15) 90%, transparent 100%)",
        }}
      >
        {/* parchment grain, faded out with the strip */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-90 mix-blend-multiply"
          style={{
            backgroundImage: `radial-gradient(120% 70% at 50% 30%, transparent 55%, rgba(140,100,40,.35) 100%), ${PARCHMENT_GRAIN}`,
            backgroundSize: "100% 100%, 60px 60px",
            maskImage:
              "linear-gradient(180deg, #000 0%, #000 40%, transparent 95%)",
            WebkitMaskImage:
              "linear-gradient(180deg, #000 0%, #000 40%, transparent 95%)",
          }}
        />
        <span
          className="relative font-display leading-none font-black text-stone-900"
          style={{ fontSize: "20cqh" }}
        >
          {noble.prestige}
        </span>
        <div className="relative flex flex-col gap-[3cqh]">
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
