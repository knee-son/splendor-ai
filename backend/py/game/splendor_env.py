"""
Gymnasium wrapper around the Splendor engine, ready for RL training.

* Discrete action space with a fixed index table (``ACTIONS``) + ``action_mask()``
* Flat float32 observation from the current player's point of view
* Opponents are played by built-in bots (``opponent="greedy"`` by default), so
  a single agent can be trained with any standard algorithm (e.g. MaskablePPO).
"""

from __future__ import annotations

import random
from itertools import combinations

import numpy as np
from gymnasium import Env, spaces

from .ai import choose_action
from .engine import GEMS, TIERS, TOKENS, WIN_POINTS, Game, action_key

# --------------------------------------------------------------------------
# fixed action table
# --------------------------------------------------------------------------

ACTIONS: list[dict] = []
for size in (3, 2, 1):
    for combo in combinations(GEMS, size):
        ACTIONS.append({"type": "take3", "gems": list(combo)})
ACTIONS += [{"type": "take2", "gem": g} for g in GEMS]
ACTIONS += [{"type": "buy", "tier": t, "slot": s} for t in TIERS for s in range(4)]
ACTIONS += [{"type": "buy_reserved", "index": i} for i in range(3)]
ACTIONS += [{"type": "reserve", "tier": t, "slot": s} for t in TIERS for s in range(4)]
ACTIONS += [{"type": "reserve_deck", "tier": t} for t in TIERS]
ACTIONS += [{"type": "discard", "gem": t} for t in TOKENS]
ACTIONS += [{"type": "pass"}]
ACTION_INDEX = {action_key(a): i for i, a in enumerate(ACTIONS)}


def _card_vec(card: dict | None) -> list[float]:
    """engine one-hot (5) + cost (5) + prestige (1) + present flag (1)."""
    if not card or card.get("hidden"):
        return [0.0] * 12
    return (
        [1.0 if card["engine"] == g else 0.0 for g in GEMS]
        + [card["cost"][g] / 7 for g in GEMS]
        + [card["prestige"] / 5, 1.0]
    )


def encode(game: Game, pid: int) -> np.ndarray:
    """Observation vector from player `pid`'s perspective (self first)."""
    v: list[float] = []
    order = [(pid + k) % game.num_players for k in range(game.num_players)]
    for k in range(4):  # always 4 player blocks (zero padded)
        if k < len(order):
            p = game.players[order[k]]
            v += [p["tokens"][t] / 7 for t in TOKENS]
            v += [p["bonuses"][g] / 7 for g in GEMS]
            v += [p["points"] / WIN_POINTS, len(p["reserved"]) / 3, 1.0]
        else:
            v += [0.0] * (len(TOKENS) + len(GEMS) + 3)
    v += [game.bank[t] / 7 for t in TOKENS]
    for t in TIERS:
        for card in game.market[t]:
            v += _card_vec(card)
        v.append(len(game.decks[t]) / 40)
    me = game.players[pid]
    for i in range(3):
        v += _card_vec(me["reserved"][i] if i < len(me["reserved"]) else None)
    for i in range(5):
        if i < len(game.nobles):
            v += [game.nobles[i]["cost"][g] / 4 for g in GEMS] + [1.0]
        else:
            v += [0.0] * 6
    v += [1.0 if game.phase == "discard" else 0.0, 1.0 if game.final_round else 0.0]
    return np.asarray(v, dtype=np.float32)


OBS_SIZE = len(encode(Game(4, seed=0), 0))


class SplendorEnv(Env):
    metadata = {"render_modes": ["ansi"]}

    def __init__(
        self,
        num_players: int = 4,
        opponent: str = "greedy",
        render_mode: str | None = "ansi",
    ):
        super().__init__()
        self.num_players = num_players
        self.opponent = opponent
        self.render_mode = render_mode
        self.action_space = spaces.Discrete(len(ACTIONS))
        self.observation_space = spaces.Box(0.0, 5.0, (OBS_SIZE,), dtype=np.float32)
        self.game: Game = Game(num_players, seed=0)
        self.agent = 0
        self._rng = random.Random()

    # compatibility with the old API
    @property
    def state(self) -> dict:
        return self.game.to_dict()

    def reset(self, seed=None, options=None):
        super().reset(seed=seed)
        self._rng = random.Random(seed)
        self.game = Game(self.num_players, seed=seed)
        self.agent = 0
        self._play_opponents()
        return encode(self.game, self.agent), {"action_mask": self.action_mask()}

    def action_mask(self) -> np.ndarray:
        mask = np.zeros(len(ACTIONS), dtype=bool)
        for a in self.game.legal_actions():
            mask[ACTION_INDEX[action_key(a)]] = True
        return mask

    def legal_actions(self) -> list[int]:
        return list(np.flatnonzero(self.action_mask()))

    def step(self, action: int):
        before = self.game.players[self.agent]["points"]
        self.game.step(ACTIONS[int(action)])
        self._play_opponents()
        g = self.game
        reward = (g.players[self.agent]["points"] - before) / WIN_POINTS
        if g.is_over:
            reward += 1.0 if self.agent in g.winners else -1.0
        obs = encode(g, self.agent)
        return obs, reward, g.is_over, False, {"action_mask": self.action_mask()}

    def _play_opponents(self):
        g = self.game
        while not g.is_over and g.current != self.agent:
            g.step(choose_action(g, self.opponent, self._rng, time_budget=0.05))

    def render(self):
        g = self.game
        lines = [f"Turn {g.turn}  current: P{g.current + 1}  phase: {g.phase}"]
        lines.append("Bank: " + " ".join(f"{t[:2]}={g.bank[t]}" for t in TOKENS))
        for i, p in enumerate(g.players):
            lines.append(
                f"P{i + 1}: {p['points']:>2} pts  "
                + " ".join(f"{t[:2]}={p['tokens'][t]}" for t in TOKENS)
                + "  bonus "
                + " ".join(f"{gm[:2]}={p['bonuses'][gm]}" for gm in GEMS)
            )
        out = "\n".join(lines)
        print(out)
        return out
