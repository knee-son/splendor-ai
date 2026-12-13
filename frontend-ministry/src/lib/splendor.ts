import diamondGem from "@/assets/images/diamond_gem.png";
import emeraldGem from "@/assets/images/emerald_gem.png";
import rubyGem from "@/assets/images/ruby_gem.png";
import sapphireGem from "@/assets/images/sapphire_gem.png";
import onyxGem from "@/assets/images/onyx_gem.png";
import goldLump from "@/assets/images/gold_lump.png";
import backTier1 from "@/assets/images/backside_tier1.png";
import backTier2 from "@/assets/images/backside_tier2.png";
import backTier3 from "@/assets/images/backside_tier3.png";

export type Gem = "diamond" | "sapphire" | "emerald" | "ruby" | "onyx";
export type Token = Gem | "gold";
export type SeatKind = "human" | "random" | "greedy" | "mcts";

export const GEMS: Gem[] = ["diamond", "sapphire", "emerald", "ruby", "onyx"];
export const TOKENS: Token[] = [...GEMS, "gold"];
export const TIERS = [3, 2, 1] as const;

export interface Card {
  id: number;
  tier: number;
  engine: Gem;
  prestige: number;
  cost: Record<Gem, number>;
  hidden?: boolean;
}

export interface Noble {
  name: string;
  prestige: number;
  cost: Record<Gem, number>;
}

export interface Player {
  tokens: Record<Token, number>;
  bonuses: Record<Gem, number>;
  cards: Card[];
  reserved: Card[];
  nobles: Noble[];
  points: number;
}

export interface GameState {
  num_players: number;
  bank: Record<Token, number>;
  market: Record<string, (Card | null)[]>;
  deck_counts: Record<string, number>;
  nobles: Noble[];
  players: Player[];
  current: number;
  turn: number;
  round: number;
  phase: "play" | "discard" | "over";
  final_round: boolean;
  winners: number[];
}

export type Action =
  | { type: "take3"; gems: Gem[] }
  | { type: "take2"; gem: Gem }
  | { type: "buy"; tier: number; slot: number }
  | { type: "buy_reserved"; index: number }
  | { type: "reserve"; tier: number; slot: number }
  | { type: "reserve_deck"; tier: number }
  | { type: "discard"; gem: Token }
  | { type: "pass" };

export interface LogEntry {
  turn: number;
  player: number;
  label: string;
  action: Action;
  card?: Card;
  noble?: Noble;
  final_round?: boolean;
  game_over?: boolean;
  winners?: number[];
}

export interface GameView {
  id: string;
  seats: SeatKind[];
  state: GameState;
  legal: string[];
  log: LogEntry[];
  event?: LogEntry;
}

export interface CoachMove {
  action: Action;
  key: string;
  label: string;
  win_rate: number;
  visits: number;
  heuristic: number;
}

export interface CoachAdvice {
  player: number;
  win_chance: number;
  moves: CoachMove[];
}

export function actionKey(a: Action): string {
  switch (a.type) {
    case "take3":
      return (
        "take3:" +
        [...a.gems].sort((x, y) => GEMS.indexOf(x) - GEMS.indexOf(y)).join(",")
      );
    case "take2":
      return `take2:${a.gem}`;
    case "buy":
    case "reserve":
      return `${a.type}:${a.tier}:${a.slot}`;
    case "buy_reserved":
      return `buy_reserved:${a.index}`;
    case "reserve_deck":
      return `reserve_deck:${a.tier}`;
    case "discard":
      return `discard:${a.gem}`;
    default:
      return "pass";
  }
}

// ---------------------------------------------------------------- visuals

// Jewel tones, deep and a little greyed so they sit with the oil-painted
// cards and antique gold instead of glowing like screen primaries.
export const GEM_STYLE: Record<
  Token,
  { fill: string; ring: string; text: string; label: string }
> = {
  diamond: {
    fill: "#e6dfcd",
    ring: "#8c8370",
    text: "#1c1917",
    label: "Diamond",
  },
  sapphire: {
    fill: "#2c5596",
    ring: "#12264a",
    text: "#ffffff",
    label: "Sapphire",
  },
  emerald: {
    fill: "#237552",
    ring: "#0b3424",
    text: "#ffffff",
    label: "Emerald",
  },
  ruby: { fill: "#9e2433", ring: "#440a12", text: "#ffffff", label: "Ruby" },
  onyx: { fill: "#36302b", ring: "#0f0c0a", text: "#ffffff", label: "Onyx" },
  gold: { fill: "#d1a443", ring: "#6e4f0e", text: "#2a1d00", label: "Gold" },
};

/** Antique-gold trim shared by coins and gem settings. */
export const GILT = "#c9a457";

export const TOKEN_IMAGES: Record<Token, string> = {
  diamond: diamondGem,
  sapphire: sapphireGem,
  emerald: emeraldGem,
  ruby: rubyGem,
  onyx: onyxGem,
  gold: goldLump,
};

/** Card backs by tier: I copper on green, II silver on navy, III gold on
  oxblood (graded by backend/py/utils/grade_card_backs.py). */
export const CARD_BACKS: Record<number, string> = {
  1: backTier1,
  2: backTier2,
  3: backTier3,
};

const art = import.meta.glob("@/assets/images/*.png", {
  eager: true,
  import: "default",
}) as Record<string, string>;

const TIER_ART = { 1: "mine", 2: "prospector", 3: "cafe" } as Record<
  number,
  string
>;

export function cardArt(card: Pick<Card, "engine" | "tier">): string {
  return art[`/src/assets/images/${card.engine}_${TIER_ART[card.tier]}.png`];
}

export function nobleArt(name: string): string {
  return art[`/src/assets/images/noble_${name}.png`];
}

export const SEAT_INFO: Record<
  SeatKind,
  { title: string; blurb: string; icon: string }
> = {
  human: {
    title: "Human",
    blurb: "Pass-and-play on this screen",
    icon: "person",
  },
  mcts: {
    title: "Nightmare",
    blurb: "Monte Carlo search · thinks ahead",
    icon: "skull",
  },
  greedy: {
    title: "Knight",
    blurb: "Sharp heuristics · plays fast",
    icon: "swords",
  },
  random: {
    title: "Peasant",
    blurb: "Random moves · a gentle start",
    icon: "psychiatry",
  },
};

export const NOBLE_TITLES: Record<string, string> = {
  magellan: "Christopher Columbus",
  teresa: "Teresa of Ávila",
  victoria: "Queen Victoria",
  isabella: "Isabella of Castile",
  joan: "Joan of Arc",
  korina: "Countess Ebba Brahe",
  legaspi: "Miguel López de Legazpi",
  pastor: "The Pastor",
  peter: "Tsar Pyotr Alekseyevich",
  sultan: "The Sultan",
};

// Flavour text for the noble detail view. Each piece of lore ties the
// figure's history to the gems their tile demands.
export const NOBLE_LORE: Record<
  string,
  { epithet: string; era: string; lore: string }
> = {
  magellan: {
    epithet: "The Admiral of the Ocean Sea",
    era: "1451 – 1506",
    lore: "He sailed west looking for the spice ports of the Indies and never admitted he had found somewhere else. He came home with gold and parrots, and with promises of more. To the merchant houses of Seville he would say only this: bring me the diamond that guides a pilot by starlight, the ruby that pays a crew, and the onyx that keeps a ledger honest. With those he could fit out a fourth voyage.",
  },
  teresa: {
    epithet: "The Reformer of Carmel",
    era: "1515 – 1582",
    lore: "In her writings she pictured the soul as a castle carved from a single diamond, with many rooms. Her convents were poor, but their patrons were not. She takes sapphire for the heavens, emerald for the gardens of her cloisters and ruby for the hearts she turned. She never keeps them. Every stone goes into stone walls, and seventeen new houses rise across Castile.",
  },
  victoria: {
    epithet: "Empress of the Jewel in the Crown",
    era: "1819 – 1901",
    lore: "Her reign outlasted ministers, wars and most of the century. She grieved forty years in black and still made sure the crown jewels were cut again and again. She wants emeralds from the mines of Muzo and rubies from Burma. A trader who brings both may find a royal warrant above the shop door.",
  },
  isabella: {
    epithet: "The Catholic Queen",
    era: "1451 – 1504",
    lore: "Legend says she pawned her own jewels to pay for a Genoese sailor's mad voyage. The truth is duller, and she likes the legend better. A queen who unites two crowns knows the price of every alliance in diamond, sapphire and emerald. She is also patient enough to pay it.",
  },
  joan: {
    epithet: "The Maid of Orléans",
    era: "c. 1412 – 1431",
    lore: "A farmer's daughter who heard saints in her father's garden and led an army at seventeen. She cares nothing for ornament. Diamond means clarity of purpose to her, and onyx means the armour she wore at the siege. Merchants who outfit her cause are remembered long after the bonfire at Rouen.",
  },
  korina: {
    epithet: "The Queen of His Heart",
    era: "1597 – 1674",
    lore: "Young Gustavus Adolphus wanted to marry her, and his mother made sure he couldn't. Ebba married a general instead and outlived them both. She ran her own estates, mines and forges in a kingdom of iron. Her standards are cold and exact: diamond, sapphire and onyx, the colours of a Swedish winter.",
  },
  legaspi: {
    epithet: "Adelantado of the Islands",
    era: "c. 1502 – 1572",
    lore: "He crossed the Pacific from New Spain and founded Manila. That made it the hub of the galleon trade, where silver from the Americas met silk and porcelain from the East. He judges a trader by whether they can deal in three worlds at once: emerald from the New World, ruby from the Old, and onyx to settle the bill.",
  },
  pastor: {
    epithet: "Shepherd of the Parish",
    era: "date unknown",
    lore: "No chronicle records his name. Every village knows him anyway. He blesses the harvest, buries the dead and keeps the parish register. He is a quiet man, yet stranger donations pass through his collection plate than through any bank: clear diamonds and deep sapphires, left anonymously by merchants who want their sins forgotten.",
  },
  peter: {
    epithet: "The Great",
    era: "1672 – 1725",
    lore: "He worked in Dutch shipyards under a false name, pulled teeth for fun and built a capital on a swamp. Pyotr Alekseyevich respects craft above birth. He demands ruby for the fire of the forge and onyx for the iron it shapes. A trader who supplies both is worth more to Russia than a prince.",
  },
  sultan: {
    epithet: "Lord of Two Seas",
    era: "the Golden Age",
    lore: "Caravans from Samarkand and galleys from Venice both end at his gate. His treasury holds an emerald as big as a fist and a throne set with sapphires. He has nothing he needs to buy. He receives merchants only for the pleasure of being outdone, and few have managed it.",
  },
};

// ---------------------------------------------------------------- api

export const API = import.meta.env.VITE_HTTP_URL ?? "http://127.0.0.1:5000";
export const WS =
  import.meta.env.VITE_WEBSOCKET_URL ?? "ws://127.0.0.1:5000/ws";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API + path, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `${res.status} ${res.statusText}`);
  }
  return res.json();
}

export const api = {
  newGame: (seats: SeatKind[]) =>
    call<GameView>("/api/games", {
      method: "POST",
      body: JSON.stringify({ seats }),
    }),
  act: (id: string, action: Action) =>
    call<GameView>(`/api/games/${id}/action`, {
      method: "POST",
      body: JSON.stringify({ action }),
    }),
  bot: (id: string) =>
    call<GameView>(`/api/games/${id}/bot`, { method: "POST" }),
  coach: (id: string, budget = 1) =>
    call<CoachAdvice>(`/api/games/${id}/coach?budget=${budget}`),
  cards: () => call<Card[]>("/cards"),
  nobles: () => call<Noble[]>("/nobles"),
};

// one colour per seat, kept clear of the gem colours: teal, violet, orange, pink
export const SEAT_COLORS = ["#5eead4", "#c4b5fd", "#fdba74", "#f9a8d4"];

export function seatName(seats: SeatKind[], i: number): string {
  const humans = seats.filter((s) => s === "human").length;
  if (seats[i] === "human") {
    if (humans === 1) return "You";
    return `Player ${i + 1}`;
  }
  // two bots of the same difficulty get numbered in seat order: Peasant 1, Peasant 2
  const same = seats.filter((s) => s === seats[i]).length;
  const title = SEAT_INFO[seats[i]].title;
  if (same === 1) return title;
  const nth = seats.slice(0, i + 1).filter((s) => s === seats[i]).length;
  return `${title} ${nth}`;
}
