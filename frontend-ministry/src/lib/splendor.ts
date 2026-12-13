import diamondGem from "@/assets/images/diamond_gem.png";
import emeraldGem from "@/assets/images/emerald_gem.png";
import rubyGem from "@/assets/images/ruby_gem.png";
import sapphireGem from "@/assets/images/sapphire_gem.png";
import onyxGem from "@/assets/images/onyx_gem.png";
import goldLump from "@/assets/images/gold_lump.png";
import cardBack from "@/assets/images/backside_card.png";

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

export const GEM_STYLE: Record<
  Token,
  { fill: string; ring: string; text: string; label: string }
> = {
  diamond: {
    fill: "#f1efe9",
    ring: "#b9b4a8",
    text: "#1c1917",
    label: "Diamond",
  },
  sapphire: {
    fill: "#1f5fd1",
    ring: "#0d2f78",
    text: "#ffffff",
    label: "Sapphire",
  },
  emerald: {
    fill: "#19944a",
    ring: "#08471f",
    text: "#ffffff",
    label: "Emerald",
  },
  ruby: { fill: "#d1262f", ring: "#62090e", text: "#ffffff", label: "Ruby" },
  onyx: { fill: "#3b322c", ring: "#120d0a", text: "#ffffff", label: "Onyx" },
  gold: { fill: "#efc23a", ring: "#8a6406", text: "#2a1d00", label: "Gold" },
};

export const TOKEN_IMAGES: Record<Token, string> = {
  diamond: diamondGem,
  sapphire: sapphireGem,
  emerald: emeraldGem,
  ruby: rubyGem,
  onyx: onyxGem,
  gold: goldLump,
};

export const CARD_BACK = cardBack;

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
    title: "Grandmaster",
    blurb: "Monte Carlo search · thinks ahead",
    icon: "psychology",
  },
  greedy: {
    title: "Merchant",
    blurb: "Sharp heuristics · plays fast",
    icon: "storefront",
  },
  random: {
    title: "Apprentice",
    blurb: "Random moves · a gentle start",
    icon: "casino",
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

export function seatName(seats: SeatKind[], i: number): string {
  const humans = seats.filter((s) => s === "human").length;
  if (seats[i] === "human") {
    if (humans === 1) return "You";
    return `Player ${i + 1}`;
  }
  return `${SEAT_INFO[seats[i]].title}`;
}
