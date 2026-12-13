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
    typeof size === "number" ? size * 0.62 : `calc(${size} * 0.62)`;
  return (
    <div
      className={`flex items-center justify-center font-display font-bold tabular-nums ${square ? "rounded-[4px]" : "rounded-full"}`}
      style={{
        width: size,
        height: size,
        fontSize,
        background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,.45), transparent 55%), ${s.fill}`,
        color: s.text,
        boxShadow: `0 0 0 1.5px ${s.ring}, 0 2px 4px rgba(0,0,0,.6)`,
        textShadow: gem === "diamond" ? "none" : "0 1px 1px rgba(0,0,0,.6)",
      }}
    >
      {n}
    </div>
  );
}
