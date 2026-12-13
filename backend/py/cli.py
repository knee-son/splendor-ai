"""
Splendor in your terminal.

    python py/cli.py                         # you vs 3 greedy bots
    python py/cli.py --bots mcts,greedy      # you vs an MCTS bot and a greedy bot
    python py/cli.py --watch --bots mcts,greedy,random
    python py/cli.py --coach                 # show the AI coach's top moves each turn
"""

import argparse
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")  # Windows consoles default to cp1252

from game.ai import BOT_KINDS, choose_action, coach  # noqa: E402
from game.engine import GEMS, GOLD, TIERS, TOKENS, Game, describe_action  # noqa: E402

C = {
    "diamond": "\033[97m",
    "sapphire": "\033[94m",
    "emerald": "\033[92m",
    "ruby": "\033[91m",
    "onyx": "\033[90m",
    "gold": "\033[93m",
}
R, B, D = "\033[0m", "\033[1m", "\033[2m"


def tok(g: str, n: int) -> str:
    return f"{C[g]}{n}{'★' if g == GOLD else '◆'}{R}"


def cost(c: dict) -> str:
    return " ".join(tok(g, n) for g, n in c["cost"].items() if n) or "free"


def render(game: Game, names: list[str]) -> None:
    print(f"\n{D}{'═' * 72}{R}")
    print(
        f"{B}Round {game.turn // game.num_players + 1}{R}  ·  {names[game.current]} to play"
    )
    print("Bank:   " + "  ".join(tok(t, game.bank[t]) for t in TOKENS))
    print("Nobles: " + "   ".join(cost(n) for n in game.nobles))
    for t in reversed(TIERS):
        row = []
        for c in game.market[t]:
            if c:
                pts = f"{B}{c['prestige']}{R}" if c["prestige"] else " "
                row.append(f"{C[c['engine']]}■{R}{pts} {cost(c)}")
            else:
                row.append("-")
        print(f"T{t} [{len(game.decks[t]):>2}]  " + "  │  ".join(row))
    for i, p in enumerate(game.players):
        mark = "►" if i == game.current else " "
        print(
            f"{mark} {names[i]:<10} {B}{p['points']:>2}{R} pts  "
            + " ".join(tok(t, p["tokens"][t]) for t in TOKENS)
            + "   bonus "
            + " ".join(f"{C[g]}{p['bonuses'][g]}{R}" for g in GEMS)
            + f"   res {len(p['reserved'])}"
        )


def main():
    ap = argparse.ArgumentParser(description="Splendor CLI")
    ap.add_argument(
        "--bots", default="greedy,greedy,greedy", help=f"comma list of {BOT_KINDS}"
    )
    ap.add_argument("--watch", action="store_true", help="bots only, no human")
    ap.add_argument("--coach", action="store_true", help="show AI suggestions")
    ap.add_argument("--seed", type=int, default=None)
    args = ap.parse_args()

    bots = args.bots.split(",")
    kinds = bots if args.watch else ["human", *bots]
    if not 2 <= len(kinds) <= 4:
        sys.exit("need 2-4 players in total")
    names = [
        "You" if k == "human" else f"{k.title()} {i + 1}" for i, k in enumerate(kinds)
    ]

    game = Game(num_players=len(kinds), seed=args.seed)
    rng = random.Random(args.seed)

    while not game.is_over:
        render(game, names)
        kind = kinds[game.current]
        if kind == "human":
            actions = game.legal_actions()
            if args.coach and game.phase == "play":
                tip = coach(game, time_budget=0.8, top=3)
                print(f"\n{C['gold']}Coach{R} (win chance {tip['win_chance']:.0%}):")
                for m in tip["moves"]:
                    print(f"   {m['label']:<40} {m['win_rate']:.0%}")
            print()
            for i, a in enumerate(actions):
                print(f"  [{i:>2}] {describe_action(game, a)}")
            while True:
                try:
                    choice = int(input("Your move: "))
                    action = actions[choice]
                    break
                except (ValueError, IndexError):
                    print("Pick a number from the list.")
                except EOFError:
                    sys.exit()
        else:
            action = choose_action(game, kind, rng, time_budget=0.4)
            print(f"{D}{names[game.current]}: {describe_action(game, action)}{R}")
        game.step(action)

    render(game, names)
    print(f"\n{B}Game over!{R} Winner: {', '.join(names[w] for w in game.winners)}")


if __name__ == "__main__":
    main()
