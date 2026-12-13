"""
Splendor CLI
============
Usage:
    python cli.py                        # player 1 is human, rest random
    python cli.py --human-slot 2         # player 2 is human (1-indexed)
    python cli.py --human-slot 0         # all random (watch mode)

Default: 4 players, human is player 1.
"""

import argparse
import random
import sys

from py.game.splendor_env import SplendorEnv

# ─────────────────────────────────────────────────────────────────────────────
# Action label decoder
# ─────────────────────────────────────────────────────────────────────────────


def decode_action(env: SplendorEnv, action: int) -> str:
    """Return a short human-readable label for an action index."""
    G = env.GEM_TYPES
    GEMS = env.GEMS

    if action == env.ACT_GOLD:
        return "Take 1 gold (wild) coin"

    if env.ACT_PAIR_START <= action < env.ACT_TRIPS_START:
        gem = G[action - env.ACT_PAIR_START]
        return f"Take 2 {gem}"

    if env.ACT_TRIPS_START <= action < env.ACT_CARD_START:
        trip = env.TRIPS_COMB[action - env.ACT_TRIPS_START]
        return f"Take 1 each of {', '.join(trip)}"

    if env.ACT_CARD_START <= action < env.ACT_PASS:
        idx = action - env.ACT_CARD_START
        slot = idx // env.ACTS_PER_CARD
        sub = idx % env.ACTS_PER_CARD
        tier_idx = slot // env.CARDS_PER_TIER
        col_idx = slot % env.CARDS_PER_TIER
        tier_key = f"t{tier_idx + 1}"

        revealed = env.state["cards"][tier_key]["revealed"]
        if col_idx < len(revealed):
            card = revealed[col_idx]
            cost_str = " ".join(f"{v}{k[:2]}" for k, v in card["cost"].items() if v)
            label = f"[T{tier_idx+1} col{col_idx+1}] {card['id']}  cost:{cost_str or 'free'}  engine:{card['engine']}  pts:{card.get('prestige',0)}"
        else:
            label = f"[T{tier_idx+1} col{col_idx+1}] (empty slot)"

        verbs = ["Buy", "Reserve", "Reserve + take gold"]
        return f"{verbs[sub]}  {label}"

    if action == env.ACT_PASS:
        return "Pass"

    return f"Unknown action {action}"


# ─────────────────────────────────────────────────────────────────────────────
# Rendering helpers
# ─────────────────────────────────────────────────────────────────────────────

ANSI_RESET = "\033[0m"
ANSI_BOLD = "\033[1m"
ANSI_YELLOW = "\033[93m"
ANSI_CYAN = "\033[96m"
ANSI_GREEN = "\033[92m"
ANSI_RED = "\033[91m"
ANSI_DIM = "\033[2m"

GEM_COLORS = {
    "diamond": "\033[97m",
    "emerald": "\033[92m",
    "sapphire": "\033[94m",
    "onyx": "\033[90m",
    "ruby": "\033[91m",
    "gold": "\033[93m",
}

GEM_SYMBOLS = {
    "diamond": "◆",
    "emerald": "◆",
    "sapphire": "◆",
    "onyx": "◆",
    "ruby": "◆",
    "gold": "★",
}


def gem_str(gem: str, count: int) -> str:
    col = GEM_COLORS.get(gem, "")
    sym = GEM_SYMBOLS.get(gem, "◆")
    return f"{col}{count}{sym}{ANSI_RESET}"


def print_divider(char="─", width=72):
    print(ANSI_DIM + char * width + ANSI_RESET)


def print_header(text: str):
    print()
    print(ANSI_BOLD + ANSI_CYAN + f"  {text}" + ANSI_RESET)
    print_divider()


def render_board(env: SplendorEnv, human_slot: int):
    """Print a clean board state to the terminal."""
    state = env.state
    cp = state["current_player"]
    G = env.GEM_TYPES

    # ── whose turn ────────────────────────────────────────────────────────────
    who = "YOU" if cp + 1 == human_slot else f"Bot {cp + 1}"
    print()
    print_divider("═")
    print(f"  {ANSI_BOLD}Turn: Player {cp+1} ({who}){ANSI_RESET}")
    print_divider("═")

    # ── bank ──────────────────────────────────────────────────────────────────
    bank = state["bank"]
    bank_parts = [gem_str(g, bank[g]) for g in G] + [gem_str("gold", bank["gold"])]
    print(f"  Bank:  {' '.join(bank_parts)}")

    # ── nobles ────────────────────────────────────────────────────────────────
    print()
    print(f"  {ANSI_BOLD}Nobles:{ANSI_RESET}")
    for noble in state["nobles"]:
        req = "  ".join(f"{v}{k[:2]}" for k, v in noble["cost"].items() if v)
        print(
            f"    {ANSI_YELLOW}★ {noble['name']:<20}{ANSI_RESET}  needs: {req}  (+3 pts)"
        )

    # ── shop ──────────────────────────────────────────────────────────────────
    print()
    print(f"  {ANSI_BOLD}Shop:{ANSI_RESET}")
    for tier_idx in range(env.NUM_TIERS - 1, -1, -1):  # T3 at top, T1 at bottom
        tier_key = f"t{tier_idx + 1}"
        tier = state["cards"][tier_key]
        pile_count = len(tier["pile"])
        print(f"  {'─'*65}")
        print(f"  Tier {tier_idx+1}  [{pile_count:>2} in deck]")
        for col_idx, card in enumerate(tier["revealed"]):
            cost_str = "  ".join(gem_str(g, v) for g, v in card["cost"].items() if v)
            eng_col = GEM_COLORS.get(card["engine"], "")
            pts = card.get("prestige", 0)
            pts_str = f"{ANSI_GREEN}{pts}pts{ANSI_RESET}" if pts else "    "
            print(
                f"    col{col_idx+1}  {eng_col}{card['id']:<10}{ANSI_RESET}"
                f"  engine:{eng_col}{card['engine'][:3]}{ANSI_RESET}"
                f"  {pts_str}"
                f"  cost: {cost_str or 'free'}"
            )

    # ── players ───────────────────────────────────────────────────────────────
    print()
    print(f"  {ANSI_BOLD}Players:{ANSI_RESET}")
    for i, p in enumerate(state["players"]):
        marker = ANSI_BOLD + ("► " if i == cp else "  ")
        name = "YOU" if i + 1 == human_slot else f"Bot {i+1}"
        coins_str = "  ".join(gem_str(g, p["coins"][g]) for g in G)
        gold_str = gem_str("gold", p["coins"]["gold"])
        income_str = (
            "  ".join(
                GEM_COLORS.get(g, "") + f"{p['income'][g]}{g[:2]}" + ANSI_RESET
                for g in G
                if p["income"][g] > 0
            )
            or "none"
        )
        print(
            f"  {marker}Player {i+1} ({name}){ANSI_RESET}"
            f"  {ANSI_GREEN}{p['prestige']} pts{ANSI_RESET}"
            f"  coins: {coins_str}  {gold_str}"
            f"  income: {income_str}"
            f"  cards:{len(p['cards'])}  nobles:{len(p['nobles'])}  reserves:{len(p['reserves'])}"
        )

    print()


# ─────────────────────────────────────────────────────────────────────────────
# Human input
# ─────────────────────────────────────────────────────────────────────────────


def prompt_human(env: SplendorEnv) -> int:
    """Show a numbered menu of legal actions and return the chosen index."""
    legal = env.legal_actions()

    print(f"\n  {ANSI_BOLD}Your legal actions:{ANSI_RESET}")
    for menu_idx, act_idx in enumerate(legal):
        print(
            f"    {ANSI_CYAN}[{menu_idx:>2}]{ANSI_RESET}  {decode_action(env, act_idx)}"
        )

    while True:
        try:
            raw = input(f"\n  Choose action (0–{len(legal)-1}): ").strip()
            choice = int(raw)
            if 0 <= choice < len(legal):
                return legal[choice]
            print(f"  Please enter a number between 0 and {len(legal)-1}.")
        except (ValueError, EOFError):
            print("  Invalid input, try again.")


# ─────────────────────────────────────────────────────────────────────────────
# Scoreboard
# ─────────────────────────────────────────────────────────────────────────────


def print_final_scores(env: SplendorEnv, human_slot: int):
    state = env.state
    print()
    print_divider("═")
    print(f"  {ANSI_BOLD}GAME OVER — Final Scores{ANSI_RESET}")
    print_divider("═")

    ranked = sorted(
        enumerate(state["players"]),
        key=lambda x: (-x[1]["prestige"], len(x[1]["cards"])),
    )

    for rank, (i, p) in enumerate(ranked):
        name = "YOU" if i + 1 == human_slot else f"Bot {i+1}"
        medal = ["🥇", "🥈", "🥉", "  "][min(rank, 3)]
        noble_pts = sum(n.get("prestige", 3) for n in p["nobles"])
        card_pts = p["prestige"] - noble_pts
        print(
            f"  {medal}  Player {i+1} ({name})"
            f"  {ANSI_BOLD}{ANSI_GREEN}{p['prestige']} pts{ANSI_RESET}"
            f"  (cards: {card_pts}  nobles: {noble_pts})"
            f"  {len(p['cards'])} cards bought"
        )

    winner_idx, winner = ranked[0]
    winner_name = "YOU" if winner_idx + 1 == human_slot else f"Bot {winner_idx+1}"
    print()
    if winner_idx + 1 == human_slot:
        print(f"  {ANSI_BOLD}{ANSI_GREEN}🎉  You win!{ANSI_RESET}")
    else:
        print(f"  {ANSI_BOLD}{winner_name} wins!{ANSI_RESET}")
    print_divider("═")
    print()


# ─────────────────────────────────────────────────────────────────────────────
# Main loop
# ─────────────────────────────────────────────────────────────────────────────


def main():
    parser = argparse.ArgumentParser(description="Splendor CLI")
    parser.add_argument(
        "--human-slot",
        type=int,
        default=1,
        help="Which player slot is human (1-indexed). Use 0 for watch mode (all random).",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=None,
        help="Random seed for reproducibility.",
    )
    args = parser.parse_args()

    human_slot = args.human_slot
    num_players = SplendorEnv.NUM_PLAYERS  # 4

    if human_slot < 0 or human_slot > num_players:
        print(f"--human-slot must be 0–{num_players}. Got {human_slot}.")
        sys.exit(1)

    env = SplendorEnv()
    env.reset(seed=args.seed)

    print()
    print(ANSI_BOLD + "  ╔══════════════════════════════╗" + ANSI_RESET)
    print(ANSI_BOLD + "  ║        S P L E N D O R       ║" + ANSI_RESET)
    print(ANSI_BOLD + "  ╚══════════════════════════════╝" + ANSI_RESET)
    if human_slot == 0:
        print("  Watch mode — all players random.")
    else:
        print(f"  You are Player {human_slot}. Others are random bots.")
    print(f"  First to 15 prestige wins. Good luck!\n")

    turn = 0
    done = False

    while not done:
        cp = env.state["current_player"]
        is_human = cp + 1 == human_slot

        render_board(env, human_slot)

        if is_human:
            action = prompt_human(env)
        else:
            # random bot: pick uniformly from legal actions
            legal = env.legal_actions()
            action = random.choice(legal)
            label = decode_action(env, action)
            print(f"  {ANSI_DIM}Bot {cp+1} plays: {label}{ANSI_RESET}")

        obs, reward, done, _, info = env.step(action)
        turn += 1

    # show final board then scores
    render_board(env, human_slot)
    print_final_scores(env, human_slot)


if __name__ == "__main__":
    main()
