"""
Splendor rules engine
=====================

A pure-Python, dependency-free implementation of the full Splendor ruleset.
Everything else (the Gymnasium env, the bots, the coach, the API) builds on it.

Actions are plain dicts so they serialise straight to JSON:

    {"type": "take3", "gems": ["diamond", "ruby", "onyx"]}   # 1-3 distinct gems
    {"type": "take2", "gem": "ruby"}                           # needs >= 4 in bank
    {"type": "buy", "tier": 2, "slot": 0}                      # from the market
    {"type": "buy_reserved", "index": 1}                       # from your hand
    {"type": "reserve", "tier": 3, "slot": 2}                  # face-up card
    {"type": "reserve_deck", "tier": 1}                        # blind, top of deck
    {"type": "discard", "gem": "gold"}                         # only when > 10 tokens
    {"type": "pass"}                                           # only when stuck
"""

from __future__ import annotations

import copy
import json
import random
from itertools import combinations
from pathlib import Path

METADATA_DIR = Path(__file__).resolve().parents[2] / "metadata"

with open(METADATA_DIR / "cards.json", "r") as f:
    CARDS: list[dict] = json.load(f)
with open(METADATA_DIR / "nobles.json", "r") as f:
    NOBLES: list[dict] = json.load(f)

GEMS: tuple[str, ...] = ("diamond", "sapphire", "emerald", "ruby", "onyx")
GOLD = "gold"
TOKENS: tuple[str, ...] = (*GEMS, GOLD)
TIERS = (1, 2, 3)
SLOTS = 4
MAX_TOKENS = 10
MAX_RESERVED = 3
WIN_POINTS = 15
GEMS_PER_PLAYER_COUNT = {2: 4, 3: 5, 4: 7}
GOLD_SUPPLY = 5
MAX_TURNS = 400  # safety valve so bot-vs-bot games always terminate

CARDS_BY_ID = {c["id"]: c for c in CARDS}


def _card(c: dict) -> dict:
    """Normalise a card record (cost in canonical gem order)."""
    return {
        "id": c["id"],
        "tier": c["tier"],
        "engine": c["engine"],
        "prestige": c["prestige"],
        "cost": {g: c["cost"].get(g, 0) for g in GEMS},
    }


def _noble(n: dict) -> dict:
    return {
        "name": n["name"],
        "prestige": n.get("prestige", 3),
        "cost": {g: n["cost"].get(g, 0) for g in GEMS},
    }


def action_key(action: dict) -> str:
    """Stable string id for an action (handy for dedup / UI keys)."""
    t = action["type"]
    if t == "take3":
        return "take3:" + ",".join(sorted(action["gems"], key=GEMS.index))
    if t == "take2":
        return f"take2:{action['gem']}"
    if t in ("buy", "reserve"):
        return f"{t}:{action['tier']}:{action['slot']}"
    if t == "buy_reserved":
        return f"buy_reserved:{action['index']}"
    if t == "reserve_deck":
        return f"reserve_deck:{action['tier']}"
    if t == "discard":
        return f"discard:{action['gem']}"
    return "pass"


class IllegalAction(ValueError):
    pass


class Game:
    """A complete Splendor game state plus the rules that mutate it."""

    def __init__(self, num_players: int = 4, seed: int | None = None):
        if num_players not in GEMS_PER_PLAYER_COUNT:
            raise ValueError("Splendor supports 2-4 players")
        self.num_players = num_players
        self.seed = seed
        self.rng = random.Random(seed)

        gem_supply = GEMS_PER_PLAYER_COUNT[num_players]
        self.bank: dict[str, int] = {**{g: gem_supply for g in GEMS}, GOLD: GOLD_SUPPLY}

        self.decks: dict[int, list[dict]] = {}
        self.market: dict[int, list[dict | None]] = {}
        for tier in TIERS:
            deck = [_card(c) for c in CARDS if c["tier"] == tier]
            self.rng.shuffle(deck)
            self.decks[tier] = deck
            self.market[tier] = [deck.pop() if deck else None for _ in range(SLOTS)]

        nobles = [_noble(n) for n in NOBLES]
        self.rng.shuffle(nobles)
        self.nobles: list[dict] = nobles[: num_players + 1]

        self.players: list[dict] = [
            {
                "tokens": {t: 0 for t in TOKENS},
                "bonuses": {g: 0 for g in GEMS},
                "cards": [],
                "reserved": [],
                "nobles": [],
                "points": 0,
            }
            for _ in range(num_players)
        ]

        self.current = 0
        self.turn = 0  # completed turns (all players)
        self.phase = "play"  # play | discard | over
        self.final_round = False
        self.winners: list[int] = []
        self.last_event: dict | None = None

    # ------------------------------------------------------------------ utils

    def clone(self) -> "Game":
        g = Game.__new__(Game)
        g.num_players = self.num_players
        g.seed = self.seed
        g.rng = random.Random(self.rng.random())
        g.bank = dict(self.bank)
        g.decks = {t: list(d) for t, d in self.decks.items()}
        g.market = {t: list(m) for t, m in self.market.items()}
        g.nobles = list(self.nobles)
        g.players = [
            {
                "tokens": dict(p["tokens"]),
                "bonuses": dict(p["bonuses"]),
                "cards": list(p["cards"]),
                "reserved": list(p["reserved"]),
                "nobles": list(p["nobles"]),
                "points": p["points"],
            }
            for p in self.players
        ]
        g.current = self.current
        g.turn = self.turn
        g.phase = self.phase
        g.final_round = self.final_round
        g.winners = list(self.winners)
        g.last_event = None
        return g

    def shuffle_hidden(self, rng: random.Random | None = None) -> None:
        """Re-shuffle the face-down decks (determinisation for search)."""
        rng = rng or self.rng
        for d in self.decks.values():
            rng.shuffle(d)

    @property
    def is_over(self) -> bool:
        return self.phase == "over"

    @staticmethod
    def token_count(player: dict) -> int:
        return sum(player["tokens"].values())

    def effective_cost(self, player: dict, card: dict) -> dict[str, int]:
        return {g: max(0, card["cost"][g] - player["bonuses"][g]) for g in GEMS}

    def gold_needed(self, player: dict, card: dict) -> int:
        return sum(
            max(0, need - player["tokens"][g])
            for g, need in self.effective_cost(player, card).items()
        )

    def can_afford(self, player: dict, card: dict) -> bool:
        return self.gold_needed(player, card) <= player["tokens"][GOLD]

    # ------------------------------------------------------------ legal moves

    def legal_actions(self) -> list[dict]:
        if self.phase == "over":
            return []
        player = self.players[self.current]

        if self.phase == "discard":
            return [
                {"type": "discard", "gem": t} for t in TOKENS if player["tokens"][t] > 0
            ]

        actions: list[dict] = []

        # take up to three different gems
        available = [g for g in GEMS if self.bank[g] > 0]
        size = min(3, len(available))
        if size:
            for combo in combinations(available, size):
                actions.append({"type": "take3", "gems": list(combo)})

        # take two of the same
        for g in GEMS:
            if self.bank[g] >= 4:
                actions.append({"type": "take2", "gem": g})

        # buy from market
        for tier in TIERS:
            for slot, card in enumerate(self.market[tier]):
                if card and self.can_afford(player, card):
                    actions.append({"type": "buy", "tier": tier, "slot": slot})

        # buy from reserve
        for i, card in enumerate(player["reserved"]):
            if self.can_afford(player, card):
                actions.append({"type": "buy_reserved", "index": i})

        # reserve
        if len(player["reserved"]) < MAX_RESERVED:
            for tier in TIERS:
                for slot, card in enumerate(self.market[tier]):
                    if card:
                        actions.append({"type": "reserve", "tier": tier, "slot": slot})
                if self.decks[tier]:
                    actions.append({"type": "reserve_deck", "tier": tier})

        if not actions:
            actions.append({"type": "pass"})
        return actions

    def is_legal(self, action: dict) -> bool:
        key = action_key(action)
        return any(action_key(a) == key for a in self.legal_actions())

    # -------------------------------------------------------------- applying

    def step(self, action: dict) -> dict:
        """Apply an action for the current player. Returns an event dict."""
        if not self.is_legal(action):
            raise IllegalAction(f"Illegal action: {action}")

        pid = self.current
        player = self.players[pid]
        t = action["type"]
        event: dict = {"player": pid, "action": action, "turn": self.turn}

        if t == "discard":
            player["tokens"][action["gem"]] -= 1
            self.bank[action["gem"]] += 1
            if self.token_count(player) <= MAX_TOKENS:
                self.phase = "play"
                self._end_turn(event)
            self.last_event = event
            return event

        if t == "take3":
            for g in action["gems"]:
                self.bank[g] -= 1
                player["tokens"][g] += 1
        elif t == "take2":
            g = action["gem"]
            self.bank[g] -= 2
            player["tokens"][g] += 2
        elif t == "buy":
            card = self.market[action["tier"]][action["slot"]]
            self._pay_for(player, card)
            self._refill(action["tier"], action["slot"])
            event["card"] = card
        elif t == "buy_reserved":
            card = player["reserved"].pop(action["index"])
            self._pay_for(player, card)
            event["card"] = card
        elif t == "reserve":
            card = self.market[action["tier"]][action["slot"]]
            player["reserved"].append(card)
            self._refill(action["tier"], action["slot"])
            event["card"] = card
            event["gold"] = self._grant_gold(player)
        elif t == "reserve_deck":
            # blind reserves stay secret from opponents until bought
            card = {**self.decks[action["tier"]].pop(), "_public": False}
            player["reserved"].append(card)
            event["card"] = card
            event["gold"] = self._grant_gold(player)
        # pass: nothing

        if self.token_count(player) > MAX_TOKENS:
            self.phase = "discard"
            event["must_discard"] = self.token_count(player) - MAX_TOKENS
        else:
            self._end_turn(event)

        self.last_event = event
        return event

    def _grant_gold(self, player: dict) -> bool:
        if self.bank[GOLD] > 0:
            self.bank[GOLD] -= 1
            player["tokens"][GOLD] += 1
            return True
        return False

    def _pay_for(self, player: dict, card: dict) -> None:
        for g, need in self.effective_cost(player, card).items():
            pay = min(need, player["tokens"][g])
            player["tokens"][g] -= pay
            self.bank[g] += pay
            short = need - pay
            if short:
                player["tokens"][GOLD] -= short
                self.bank[GOLD] += short
        player["cards"].append(card)
        player["bonuses"][card["engine"]] += 1
        player["points"] += card["prestige"]

    def _refill(self, tier: int, slot: int) -> None:
        deck = self.decks[tier]
        self.market[tier][slot] = deck.pop() if deck else None

    def _end_turn(self, event: dict) -> None:
        pid = self.current
        player = self.players[pid]

        # noble visit (at most one per turn; pick the first that qualifies)
        for i, noble in enumerate(self.nobles):
            if all(player["bonuses"][g] >= n for g, n in noble["cost"].items()):
                self.nobles.pop(i)
                player["nobles"].append(noble)
                player["points"] += noble["prestige"]
                event["noble"] = noble
                break

        if player["points"] >= WIN_POINTS and not self.final_round:
            self.final_round = True
            event["final_round"] = True

        self.current = (pid + 1) % self.num_players
        self.turn += 1

        round_complete = self.current == 0
        if (self.final_round and round_complete) or self.turn >= MAX_TURNS:
            self._finish()
            event["game_over"] = True
            event["winners"] = self.winners

    def _finish(self) -> None:
        self.phase = "over"
        best = max(p["points"] for p in self.players)
        contenders = [i for i, p in enumerate(self.players) if p["points"] == best]
        fewest = min(len(self.players[i]["cards"]) for i in contenders)
        self.winners = [
            i for i in contenders if len(self.players[i]["cards"]) == fewest
        ]

    # ------------------------------------------------------------- serialise

    def to_dict(self, viewer: int | None = None) -> dict:
        """JSON-safe snapshot. Hides opponents' blind-reserved cards from `viewer`."""
        players = []
        for i, p in enumerate(self.players):
            reserved = p["reserved"]
            if viewer is not None and i != viewer:
                reserved = [
                    c if c.get("_public", True) else {"hidden": True, "tier": c["tier"]}
                    for c in reserved
                ]
            players.append(
                {
                    "tokens": dict(p["tokens"]),
                    "bonuses": dict(p["bonuses"]),
                    "cards": [dict(c) for c in p["cards"]],
                    "reserved": [dict(c) for c in reserved],
                    "nobles": [dict(n) for n in p["nobles"]],
                    "points": p["points"],
                }
            )
        return {
            "num_players": self.num_players,
            "bank": dict(self.bank),
            "market": {str(t): copy.deepcopy(self.market[t]) for t in TIERS},
            "deck_counts": {str(t): len(self.decks[t]) for t in TIERS},
            "nobles": [dict(n) for n in self.nobles],
            "players": players,
            "current": self.current,
            "turn": self.turn,
            "round": self.turn // self.num_players + 1,
            "phase": self.phase,
            "final_round": self.final_round,
            "winners": list(self.winners),
        }


def describe_action(game: Game, action: dict) -> str:
    """Human-friendly one-liner, evaluated against the state *before* the action."""
    t = action["type"]
    if t == "take3":
        return "Take " + ", ".join(action["gems"])
    if t == "take2":
        return f"Take two {action['gem']}"
    if t == "buy":
        c = game.market[action["tier"]][action["slot"]]
        pts = f" ({c['prestige']} pts)" if c and c["prestige"] else ""
        return f"Buy tier-{action['tier']} {c['engine'] if c else '?'} card{pts}"
    if t == "buy_reserved":
        c = game.players[game.current]["reserved"][action["index"]]
        pts = f" ({c['prestige']} pts)" if c["prestige"] else ""
        return f"Buy reserved {c['engine']} card{pts}"
    if t == "reserve":
        c = game.market[action["tier"]][action["slot"]]
        return f"Reserve tier-{action['tier']} {c['engine'] if c else '?'} card"
    if t == "reserve_deck":
        return f"Reserve blind from tier-{action['tier']} deck"
    if t == "discard":
        return f"Return a {action['gem']} token"
    return "Pass"
