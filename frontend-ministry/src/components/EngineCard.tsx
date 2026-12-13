import type { Card, GemType } from "@/types/splendor";

import diamondGem from "../assets/images/diamond_gem.png";
import emeraldGem from "../assets/images/emerald_gem.png";
import rubyGem from "../assets/images/ruby_gem.png";
import sapphireGem from "../assets/images/sapphire_gem.png";
import onyxGem from "../assets/images/onyx_gem.png";

const tierToCategory: Record<number, string> = {
  1: "mine",
  2: "prospector",
  3: "cafe",
};

const gemImages: Record<GemType, string> = {
  diamond: diamondGem,
  sapphire: sapphireGem,
  emerald: emeraldGem,
  ruby: rubyGem,
  onyx: onyxGem,
};

interface CardProps {
  cardInfo: Card;
}

const images = import.meta.glob("@/assets/images/*.png", { eager: true });

export default function EngineCard({ cardInfo }: CardProps) {
  const engine = cardInfo?.engine;
  const category = tierToCategory[cardInfo?.tier];

  const imageKey = `/src/assets/images/${engine}_${category}.png`;
  const imageSrc = (images[imageKey] as { default: string })?.default;

  return (
    <div
      className="h-full aspect-[4/5] border border-gray-500 rounded-lg shadow-md relative font-semibold [container-type:size]"
      style={{
        backgroundImage: `url(${imageSrc})`,
        backgroundSize: "cover",
        backgroundPosition: "top center",
      }}
    >
      {/* card header */}
      <div className="absolute h-1/5 w-full flex justify-between items-start p-[4%] bg-gray-400/60 rounded-t-md">
        <div
          className="flex items-center justify-center h-full font-extrabold text-white text-[clamp(0.75rem,3cqw,1.5rem)]"
          style={{ WebkitTextStroke: "1px #111111" }}
        >
          {cardInfo?.prestige ? cardInfo.prestige : ""}
        </div>

        <div className="h-full aspect-square">
          <img
            src={gemImages[cardInfo?.engine]}
            alt={cardInfo?.engine}
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      {/* gem costs section */}
      <div className="absolute bottom-[4%] left-[6%] rounded-md">
        <div className="flex flex-col gap-[2%]">
          {Object.entries(cardInfo?.cost || {})
            .filter(([, amount]) => !!amount)
            .map(([gem, amount]) => {
              const gemKey = gem as GemType;
              return (
                <div key={gemKey} className="flex items-center gap-[4%]">
                  <img
                    src={gemImages[gemKey]}
                    alt={gemKey}
                    className="w-[clamp(12px,5cqw,24px)] h-[clamp(12px,5cqw,24px)] object-contain"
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
