import type { ReactNode } from "react";

// small gold-trimmed bubble shown above its `group/tip` parent on hover/focus
export default function Tooltip({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <span
      id={id}
      role="tooltip"
      className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 translate-y-1 rounded-lg bg-velvet-950/95 px-2.5 py-1.5 text-center font-serif text-[13px] leading-snug whitespace-nowrap text-stone-200 opacity-0 shadow-lg ring-1 ring-gold-400/40 transition duration-150 group-hover/tip:translate-y-0 group-hover/tip:opacity-100 group-hover/tip:delay-300 group-focus-visible/tip:translate-y-0 group-focus-visible/tip:opacity-100"
    >
      {children}
      <span className="absolute top-full left-1/2 -mt-1 size-2 -translate-x-1/2 rotate-45 bg-velvet-950/95 ring-1 ring-gold-400/40 [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
    </span>
  );
}
