"""
Splendor AI
===========

Three bot personalities, from dumb to scary:

* ``random``  - uniformly random legal moves (the baseline every model must beat)
* ``greedy``  - a hand-tuned one-ply heuristic: chases cheap points, engine
                bonuses that unlock nobles, and gems for the cards it wants
* ``mcts``    - flat Monte Carlo tree search (UCB1 at the root) over the
                greedy policy's candidate moves, with determinised decks and
                depth-limited greedy rollouts scored by a position evaluator

The same search powers the **coach**: it ranks every candidate move for the
human, with an estimated win probability for each.
"""

from __future__ import annotations

import math
import random
import time

from .engine import GEMS, GOLD, MAX_TOKENS, Game, action_key, describe_action

# --------------------------------------------------------------------------
# position evaluation
# --------------------------------------------------------------------------


def _noble_progress(game: Game, player: dict) -> float:
    """How close the player is to each remaining noble (0..1 each, squared)."""
    total = 0.0
    for noble in game.nobles:
        need = sum(noble["cost"].values())
        have = sum(min(player["bonuses"][g], n) for g, n in noble["cost"].items())
        total += (have / need) ** 2 if need else 0
    return total


def evaluate(game: Game, pid: int) -> float:
    """Heuristic value of the position for player `pid` (bigger = better)."""
    p = game.players[pid]
    bonuses = sum(p["bonuses"].values())
    tokens = sum(p["tokens"][g] for g in GEMS) + 1.5 * p["tokens"][GOLD]
    reserved_value = sum(
        c["prestige"] * 0.25 for c in p["reserved"] if game.can_afford(p, c)
    )
    return (
        p["points"] * 1.0
        + bonuses * 0.55
        + tokens * 0.08
        + _noble_progress(game, p) * 0.9
        + reserved_value
    )


def relative_value(game: Game, pid: int) -> float:
    """Squash (my eval - best opponent eval) into a 0..1 'win-ish' score."""
    if game.is_over:
        if pid in game.winners:
            return 1.0 / len(game.winners)
        return 0.0
    mine = evaluate(game, pid)
    best_other = max(evaluate(game, i) for i in range(game.num_players) if i != pid)
    return 1.0 / (1.0 + math.exp(-(mine - best_other) / 2.5))


# --------------------------------------------------------------------------
# greedy one-ply policy
# --------------------------------------------------------------------------


def _gem_desire(game: Game, player: dict) -> dict[str, float]:
    """How much the player wants one more token of each gem colour."""
    desire = {g: 0.05 for g in GEMS}
    targets = [c for tier in game.market.values() for c in tier if c] + player[
        "reserved"
    ]
    scored = []
    for c in targets:
        if c.get("hidden"):
            continue
        eff = game.effective_cost(player, c)
        missing = {g: max(0, eff[g] - player["tokens"][g]) for g in GEMS}
        dist = max(0, sum(missing.values()) - player["tokens"][GOLD])
        worth = 1.0 + c["prestige"] * 0.9 + _bonus_worth(game, player, c["engine"])
        scored.append((worth / (1 + dist) ** 1.4, missing))
    scored.sort(key=lambda s: -s[0])
    for weight, missing in scored[:4]:
        for g, m in missing.items():
            if m:
                desire[g] += weight * min(m, 2) / 2
    return desire


def _bonus_worth(game: Game, player: dict, gem: str) -> float:
    """Value of gaining one permanent bonus of `gem` (noble progress + discounts)."""
    worth = 0.35
    for noble in game.nobles:
        if player["bonuses"][gem] < noble["cost"][gem]:
            need = sum(
                max(0, n - player["bonuses"][g]) for g, n in noble["cost"].items()
            )
            worth += 1.2 / max(need, 1)
    return worth


def score_actions(
    game: Game, actions: list[dict] | None = None
) -> list[tuple[float, dict]]:
    """Cheap heuristic score for each legal action of the current player."""
    pid = game.current
    player = game.players[pid]
    actions = actions if actions is not None else game.legal_actions()
    desire = _gem_desire(game, player)
    held = Game.token_count(player)
    leader = max(p["points"] for p in game.players)
    endgame = leader >= 10

    out: list[tuple[float, dict]] = []
    for a in actions:
        t = a["type"]
        s = 0.0
        if t == "take3":
            s = sum(desire[g] for g in a["gems"]) + 0.1 * len(a["gems"])
            overflow = held + len(a["gems"]) - MAX_TOKENS
            if overflow > 0:
                s -= 0.6 * overflow
        elif t == "take2":
            s = desire[a["gem"]] * 1.7 + 0.15
            overflow = held + 2 - MAX_TOKENS
            if overflow > 0:
                s -= 0.6 * overflow
        elif t in ("buy", "buy_reserved"):
            card = (
                game.market[a["tier"]][a["slot"]]
                if t == "buy"
                else player["reserved"][a["index"]]
            )
            gold_spent = game.gold_needed(player, card)
            spent = sum(game.effective_cost(player, card).values())
            s = (
                3.0
                + card["prestige"] * (2.2 if endgame else 1.6)
                + _bonus_worth(game, player, card["engine"]) * 1.4
                - 0.12 * spent
                - 0.35 * gold_spent
            )
            if player["points"] + card["prestige"] >= 15:
                s += 25  # winning move
            if t == "buy_reserved":
                s += 0.4  # frees a reserve slot
        elif t in ("reserve", "reserve_deck"):
            gold = 0.5 if game.bank[GOLD] > 0 and held < MAX_TOKENS else 0
            if t == "reserve":
                card = game.market[a["tier"]][a["slot"]]
                dist = game.gold_needed(player, card)
                s = gold + card["prestige"] * 0.35 / (1 + dist * 0.4) - 0.3
                # deny an opponent's winning card
                for i, opp in enumerate(game.players):
                    if i != pid and opp["points"] + card["prestige"] >= 15:
                        if game.can_afford(opp, card):
                            s += 6
            else:
                s = gold - 0.6 + 0.2 * a["tier"]
            s -= 0.4 * len(player["reserved"])
        elif t == "discard":
            g = a["gem"]
            s = -(desire[g] if g != GOLD else 5.0)
        else:  # pass
            s = -10
        out.append((s, a))
    return out


def greedy_action(game: Game, rng: random.Random, noise: float = 0.15) -> dict:
    scored = score_actions(game)
    if noise:
        scored = [(s + rng.random() * noise, a) for s, a in scored]
    return max(scored, key=lambda x: x[0])[1]


# --------------------------------------------------------------------------
# Monte Carlo search
# --------------------------------------------------------------------------


def _rollout(game: Game, pid: int, depth: int, rng: random.Random) -> float:
    g = game
    steps = 0
    while not g.is_over and steps < depth:
        g.step(greedy_action(g, rng, noise=0.2))
        steps += 1
    return relative_value(g, pid)


def search(
    game: Game,
    time_budget: float = 0.6,
    max_candidates: int = 10,
    rollout_turns: int = 5,
    seed: int | None = None,
) -> list[dict]:
    """
    Flat UCB1 Monte Carlo search for the current player.
    Returns candidate moves sorted best-first with visit stats.
    """
    rng = random.Random(seed)
    pid = game.current
    legal = game.legal_actions()
    if len(legal) == 1:
        a = legal[0]
        return [
            {
                "action": a,
                "key": action_key(a),
                "label": describe_action(game, a),
                "win_rate": relative_value(game, pid),
                "visits": 1,
                "heuristic": 0.0,
            }
        ]

    scored = sorted(score_actions(game, legal), key=lambda x: -x[0])
    candidates = scored[:max_candidates]
    # always consider every affordable purchase
    keys = {action_key(a) for _, a in candidates}
    for s, a in scored[max_candidates:]:
        if a["type"] in ("buy", "buy_reserved") and action_key(a) not in keys:
            candidates.append((s, a))

    n = len(candidates)
    visits = [0] * n
    totals = [0.0] * n
    depth = rollout_turns * game.num_players
    deadline = time.perf_counter() + time_budget
    alive = list(range(n))
    rounds = 0

    # Paired successive halving: every surviving candidate is rolled out
    # against the *same* deck shuffle and dice each round (common random
    # numbers), so differences between moves aren't drowned by luck.
    # Every few rounds the weaker half is dropped.
    while True:
        world = rng.random()
        for i in alive:
            r = random.Random(world)
            sim = game.clone()
            sim.shuffle_hidden(r)
            sim.step(candidates[i][1])
            while sim.phase == "discard" and sim.current == pid:
                sim.step(greedy_action(sim, r, noise=0))
            totals[i] += _rollout(sim, pid, depth, r)
            visits[i] += 1
        rounds += 1
        if time.perf_counter() > deadline or rounds >= 400:
            break
        if rounds % 6 == 0 and len(alive) > 3:
            alive.sort(key=lambda k: -totals[k] / visits[k])
            alive = alive[: max(3, (len(alive) + 1) // 2)]

    results = []
    for i, (h, a) in enumerate(candidates):
        results.append(
            {
                "action": a,
                "key": action_key(a),
                "label": describe_action(game, a),
                "win_rate": totals[i] / visits[i] if visits[i] else 0.0,
                "visits": visits[i],
                "heuristic": round(h, 3),
            }
        )
    # survivors first (most-tested), then by estimated value
    results.sort(key=lambda r: (-r["visits"], -r["win_rate"]))
    return results


# --------------------------------------------------------------------------
# bots
# --------------------------------------------------------------------------

BOT_KINDS = ("random", "greedy", "mcts")


def choose_action(
    game: Game,
    kind: str,
    rng: random.Random | None = None,
    time_budget: float = 0.5,
) -> dict:
    rng = rng or random.Random()
    if kind == "random":
        return rng.choice(game.legal_actions())
    if kind == "greedy" or game.phase == "discard":
        return greedy_action(game, rng)
    if kind == "mcts":
        return search(game, time_budget=time_budget, seed=rng.random())[0]["action"]
    raise ValueError(f"unknown bot kind {kind!r}")


def coach(game: Game, time_budget: float = 1.0, top: int = 5) -> dict:
    """Ranked move suggestions for whoever is to play, with win estimates."""
    results = search(game, time_budget=time_budget, max_candidates=12)
    best = results[0]
    return {
        "player": game.current,
        "win_chance": best["win_rate"],
        "moves": results[:top],
    }


def play_game(kinds: list[str], seed: int | None = None, time_budget: float = 0.1):
    """Play one full bot game. Returns the finished Game."""
    rng = random.Random(seed)
    g = Game(num_players=len(kinds), seed=seed)
    while not g.is_over:
        g.step(choose_action(g, kinds[g.current], rng, time_budget))
    return g
