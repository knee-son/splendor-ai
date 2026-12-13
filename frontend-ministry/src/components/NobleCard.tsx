import type { Noble, GemType } from "@/types/splendor";

import diamondGem from "../assets/images/diamond_gem.png";
import emeraldGem from "../assets/images/emerald_gem.png";
import rubyGem from "../assets/images/ruby_gem.png";
import sapphireGem from "../assets/images/sapphire_gem.png";
import onyxGem from "../assets/images/onyx_gem.png";

interface NobleProps {
  nobleInfo: Noble;
}

const gemImages: Record<GemType, string> = {
  diamond: diamondGem,
  sapphire: sapphireGem,
  emerald: emeraldGem,
  ruby: rubyGem,
  onyx: onyxGem,
};

const images = import.meta.glob("@/assets/images/*.png", { eager: true });

export default function NobleCard({ nobleInfo }: NobleProps) {
  const name = nobleInfo?.name;

  const imageKey = `/src/assets/images/noble_${name}.png`;
  const imageSrc = (images[imageKey] as { default: string })?.default;

  return (
    <div
      className="h-full aspect-square border border-gray-800 rounded-lg shadow-md relative font-semibold [container-type:size]"
      style={{
        backgroundImage: `url(${imageSrc})`,
        backgroundSize: "cover",
        backgroundPosition: "top center",
      }}
    >
      <div className="absolute h-1/5 w-full flex justify-between items-start p-[4%] bg-gray-400/60 rounded-t-md">
        <div
          className="flex items-center justify-center h-full font-extrabold text-white"
          style={{
            WebkitTextStroke: "1px #111111",
            fontSize: "clamp(0.75rem, 3cqw, 1.5rem)",
          }}
        >
          {nobleInfo?.prestige ? nobleInfo.prestige : ""}
        </div>
      </div>

      {/* gem costs panel */}
      <div className="absolute bottom-[4%] left-[6%] rounded-md">
        <div className="flex flex-col gap-[2%]">
          {Object.entries(nobleInfo?.cost || {})
            .filter(([, amount]) => !!amount)
            .map(([gem, amount]) => {
              const gemKey = gem as GemType;
              return (
                <div key={gemKey} className="flex items-center gap-[4%]">
                  <img
                    src={gemImages[gemKey]}
                    alt={gemKey}
                    className="object-contain"
                    style={{
                      width: "clamp(12px, 5cqw, 24px)",
                      height: "clamp(12px, 5cqw, 24px)",
                    }}
                  />
                  <span
                    className="text-white font-bold leading-none"
                    style={{ fontSize: "clamp(0.6rem, 2.5cqw, 1rem)" }}
                  >
                    {amount}
                  </span>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
