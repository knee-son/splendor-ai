import { useEffect, useRef } from "react";
import { SEAT_COLORS, type LogEntry } from "@/lib/splendor";

const VERBS: Record<string, string> = {
  Take: "takes",
  Buy: "buys",
  Reserve: "reserves",
  Return: "returns",
  Pass: "passes",
};
const thirdPerson = (label: string, name: string) => {
  if (name === "You") return label.charAt(0).toLowerCase() + label.slice(1);
  const [first, ...rest] = label.split(" ");
  return [VERBS[first] ?? first.toLowerCase(), ...rest].join(" ");
};

// each seat's colour, so lines in the chronicle can be told apart at a glance
export function SeatDot({ index }: { index: number }) {
  return (
    <span
      aria-hidden
      className="mr-1.5 inline-block h-2 w-2 rounded-full align-[0.08em]"
      style={{ background: SEAT_COLORS[index % SEAT_COLORS.length] }}
    />
  );
}

export default function GameLog({
  log,
  names,
}: {
  log: LogEntry[];
  names: string[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({
      top: ref.current.scrollHeight,
      behavior: "smooth",
    });
  }, [log.length]);

  return (
    <div className="panel flex min-h-0 flex-1 flex-col p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className="material-symbols-outlined text-gold-300">
          history_edu
        </span>
        <span className="font-display text-sm font-bold tracking-widest text-gold-100">
          CHRONICLE
        </span>
      </div>
      <div
        ref={ref}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1 font-serif text-[15px] leading-snug"
      >
        {log.length === 0 && (
          <p className="text-stone-500 italic">The game begins…</p>
        )}
        {log.map((e, i) => (
          <div key={`${e.turn}-${i}`} className="animate-deal text-stone-300">
            <span className="whitespace-nowrap font-semibold text-gold-100">
              <SeatDot index={e.player} />
              {names[e.player]}
            </span>{" "}
            <span>{thirdPerson(e.label, names[e.player])}</span>
            {e.noble && (
              <span className="text-gold-300">
                {" "}
                · visited by {e.noble.name} ✦
              </span>
            )}
            {e.final_round && (
              <span className="text-rose-300"> · final round!</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
