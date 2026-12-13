import {
  GEM_STYLE,
  TOKEN_IMAGES,
  type Token as TokenType,
} from "@/lib/splendor";

interface Props {
  token: TokenType;
  size?: number;
  count?: number;
  dim?: boolean;
  className?: string;
}

/** A poker-chip style gem token with an optional count badge. */
export default function Token({
  token,
  size = 40,
  count,
  dim,
  className = "",
}: Props) {
  const s = GEM_STYLE[token];
  return (
    <div
      className={`relative shrink-0 rounded-full transition ${dim ? "opacity-30 grayscale" : ""} ${className}`}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,.55), transparent 45%), ${s.fill}`,
        boxShadow: `0 0 0 ${Math.max(2, size / 14)}px ${s.ring} inset, 0 0 0 ${Math.max(3, size / 9)}px ${s.fill} inset, 0 ${size / 10}px ${size / 5}px rgba(0,0,0,.55)`,
      }}
    >
      <div
        className="absolute rounded-full border border-dashed"
        style={{ inset: size * 0.1, borderColor: `${s.ring}aa` }}
      />
      <img
        src={TOKEN_IMAGES[token]}
        alt={s.label}
        draggable={false}
        className="absolute object-contain drop-shadow"
        style={{ inset: size * 0.2, width: size * 0.6, height: size * 0.6 }}
      />
      {count !== undefined && (
        <span
          key={count}
          className="animate-pop absolute -right-1.5 -bottom-1.5 flex min-w-[1.4em] items-center justify-center rounded-full border border-gold-300/60 bg-velvet-950 px-1 font-bold text-gold-100 tabular-nums"
          style={{
            fontSize: Math.max(10, size * 0.32),
            height: Math.max(16, size * 0.46),
          }}
        >
          {count}
        </span>
      )}
    </div>
  );
}

/** Tiny cost pip used on cards and nobles. */
export function CostPip({
  gem,
  n,
  size = 20,
  square,
}: {
  gem: TokenType;
  n: number;
  size?: number | string;
  square?: boolean;
}) {
  const s = GEM_STYLE[gem];
  const fontSize =
    typeof size === "number" ? size * 0.56 : `calc(${size} * 0.56)`;
  const light = `color-mix(in srgb, ${s.fill} 80%, white)`;
  const dark = `color-mix(in srgb, ${s.fill} 80%, ${s.ring})`;
  // Card costs are tokens: an octagonal "emerald cut" stone.
  // Noble costs are bonuses (cards): a square "princess cut" stone.
  const shape = square
    ? "polygon(12% 0, 88% 0, 100% 12%, 100% 88%, 88% 100%, 12% 100%, 0 88%, 0 12%)"
    : "polygon(29% 0, 71% 0, 100% 29%, 100% 71%, 71% 100%, 29% 100%, 0 71%, 0 29%)";
  const facets = square
    ? `conic-gradient(from -45deg, ${light} 0 25%, ${s.fill} 0 50%, ${dark} 0 75%, ${s.fill} 0)`
    : `conic-gradient(from -22.5deg, ${light} 0 12.5%, ${s.fill} 0 25%, ${dark} 0 37.5%, ${s.fill} 0 50%, ${dark} 0 62.5%, ${s.fill} 0 75%, ${light} 0 87.5%, ${s.fill} 0)`;
  return (
    <div
      className="relative shrink-0"
      style={{
        width: size,
        height: size,
        filter: "drop-shadow(0 1px 1.5px rgba(0,0,0,.55))",
      }}
    >
      {/* girdle: thin dark edge */}
      <div
        className="absolute inset-0"
        style={{ clipPath: shape, background: dark }}
      />
      {/* crown facets */}
      <div
        className="absolute"
        style={{ inset: "6%", clipPath: shape, background: facets }}
      />
      {/* table */}
      <div
        className="absolute"
        style={{
          inset: "24%",
          clipPath: shape,
          background: `linear-gradient(160deg, ${light}, ${s.fill} 70%)`,
        }}
      />
      <span
        className="absolute inset-0 flex items-center justify-center font-sans leading-none font-extrabold tabular-nums"
        style={{
          fontSize,
          color: s.text,
          textShadow:
            gem === "diamond"
              ? "0 0 2px rgba(255,255,255,.9)"
              : `0 0 2px ${s.ring}, 0 1px 1px rgba(0,0,0,.6)`,
        }}
      >
        {n}
      </span>
    </div>
  );
}
