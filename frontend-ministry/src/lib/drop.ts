/**
 * What dropping a card on your own area should do: market card (tier, slot),
 * or the top of a deck pile when slot is null (a blind reserve).
 */
export type DropOutcome = "choose" | "buy" | "reserve" | "none";

export function dropOutcome(
  legal: ReadonlySet<string>,
  tier: number,
  slot: number | null,
): DropOutcome {
  if (slot === null)
    return legal.has(`reserve_deck:${tier}`) ? "reserve" : "none";
  const buy = legal.has(`buy:${tier}:${slot}`);
  const reserve = legal.has(`reserve:${tier}:${slot}`);
  if (buy && reserve) return "choose";
  if (buy) return "buy";
  if (reserve) return "reserve";
  return "none";
}
