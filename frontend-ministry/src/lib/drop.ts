/** What dropping market card (tier, slot) on your own area should do. */
export type DropOutcome = "choose" | "buy" | "reserve" | "none";

export function dropOutcome(
  legal: ReadonlySet<string>,
  tier: number,
  slot: number,
): DropOutcome {
  const buy = legal.has(`buy:${tier}:${slot}`);
  const reserve = legal.has(`reserve:${tier}:${slot}`);
  if (buy && reserve) return "choose";
  if (buy) return "buy";
  if (reserve) return "reserve";
  return "none";
}
