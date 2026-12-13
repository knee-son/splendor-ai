import json
import re
from itertools import combinations

import numpy as np
from gymnasium import Env, spaces
from gymnasium.utils import seeding
from py.core.path_manager import METADATA_DIR

with open(METADATA_DIR / "cards.json", "r") as f:
    CARDS = json.load(f)
with open(METADATA_DIR / "nobles.json", "r") as f:
    NOBLES = json.load(f)


class SplendorEnv(Env):
    metadata = {"render_modes": ["ansi"]}

    GEM_TYPES = sorted(set([card["engine"] for card in CARDS]))
    GEMS = len(GEM_TYPES)
    TRIPS_COMB = list(combinations(GEM_TYPES, 3))
    NUM_PLAYERS = 4
    NUM_TIERS = 3
    CARDS_PER_TIER = 4
    NUM_NOBLES = 5

    MAX_CARD_COST = max([engine for card in CARDS for engine in card["cost"].values()])
    MAX_NOBLE_COST = max(
        [engine for noble in NOBLES for engine in noble["cost"].values()]
    )

    # ---------------------------------------------------------------------------
    # Action index layout (matches action_space order)
    # ---------------------------------------------------------------------------
    # [0]                          → take gold (yellow joker)
    # [1 .. GEMS]                  → take pair of gem g  (index = 1 + g_idx)
    # [GEMS+1 .. GEMS+len(TRIPS)]  → take 3 different gems
    # then for each (tier, col) card slot  (NUM_TIERS * CARDS_PER_TIER cards):
    #   +0 → buy card
    #   +1 → reserve card
    #   +2 → reserve card + take gold from bank
    # last index                   → pass

    ACT_GOLD = 0
    ACT_PAIR_START = 1
    ACT_TRIPS_START = 1 + GEMS  # = 6
    ACT_CARD_START = 1 + GEMS + len(list(combinations(GEM_TYPES, 3)))

    # 3 sub-actions per card slot
    ACTS_PER_CARD = 3
    # total card action block: NUM_TIERS * CARDS_PER_TIER * ACTS_PER_CARD
    ACT_PASS = ACT_CARD_START + NUM_TIERS * CARDS_PER_TIER * ACTS_PER_CARD

    def __init__(self, render_mode=metadata["render_modes"][0]):
        super().__init__()

        NUM_CARDS = self.NUM_TIERS * self.CARDS_PER_TIER
        GEMS = len(self.GEM_TYPES)
        OPPONENTS = self.NUM_PLAYERS - 1

        MAX_CARD_PRESTIGE = max([card["prestige"] for card in CARDS])

        self.observation_space = spaces.Dict(
            {
                "player_throughput": spaces.Box(
                    low=0, high=10, shape=(GEMS,), dtype=np.int32
                ),
                "player_gem_coins": spaces.Box(
                    low=0, high=7, shape=(GEMS,), dtype=np.int32
                ),
                "player_gold_coins": spaces.Box(
                    low=0, high=5, shape=(1,), dtype=np.int32
                ),
                "player_reserves": spaces.Box(
                    low=0, high=3, shape=(1,), dtype=np.int32
                ),
                "player_prestige": spaces.Box(
                    low=0, high=25, shape=(1,), dtype=np.int32
                ),
                "opponents_throughput": spaces.Box(
                    low=0, high=10, shape=(OPPONENTS, GEMS), dtype=np.int32
                ),
                "opponents_gem_coins": spaces.Box(
                    low=0, high=7, shape=(OPPONENTS, GEMS), dtype=np.int32
                ),
                "opponents_gold_coins": spaces.Box(
                    low=0, high=5, shape=(OPPONENTS,), dtype=np.int32
                ),
                "opponents_reserves": spaces.Box(
                    low=0, high=3, shape=(OPPONENTS,), dtype=np.int32
                ),
                "opponents_prestige": spaces.Box(
                    low=0, high=25, shape=(OPPONENTS,), dtype=np.int32
                ),
                "shop_throughput": spaces.Box(
                    low=0, high=GEMS - 1, shape=(NUM_CARDS,), dtype=np.int32
                ),
                "shop_cost": spaces.Box(
                    low=0,
                    high=self.MAX_CARD_COST,
                    shape=(NUM_CARDS, GEMS),
                    dtype=np.int32,
                ),
                "shop_prestige": spaces.Box(
                    low=0, high=MAX_CARD_PRESTIGE, shape=(NUM_CARDS,), dtype=np.int32
                ),
                "nobles_cost": spaces.Box(
                    low=0,
                    high=self.MAX_NOBLE_COST,
                    shape=(self.NUM_NOBLES, GEMS),
                    dtype=np.int32,
                ),
                "bank_gems": spaces.Box(low=0, high=7, shape=(GEMS,), dtype=np.int32),
                "bank_gold": spaces.Box(low=0, high=5, shape=(1,), dtype=np.int32),
            }
        )

        self.action_space = spaces.Discrete(
            1  # take gold
            + len(self.GEM_TYPES)  # take gem pair
            + len(self.TRIPS_COMB)  # take three gems
            + self.NUM_TIERS * self.CARDS_PER_TIER * 3  # buy / reserve / reserve+gold
            + 1  # pass
        )

        self.render_mode = render_mode

        # initialise mutable state placeholders so linters/type checkers are happy
        self.state: dict = {}
        self.last_chance: int = 0
        self.observation: dict = {}

    # -------------------------------------------------------------------------
    # reset
    # -------------------------------------------------------------------------

    def reset(self, seed=None, options=None):
        super().reset(seed=seed)
        self.np_random, _ = seeding.np_random(seed)

        self.cards = CARDS.copy()
        self.np_random.shuffle(self.cards)

        self.nobles = NOBLES.copy()
        self.np_random.shuffle(self.nobles)

        self.last_chance = 0  # counts how many players have had their last turn

        self.state = self._get_initial_state()

        for i in range(self.NUM_TIERS):
            key = f"t{i+1}"
            self.state["cards"][key]["pile"] = [
                card for card in self.cards if card["tier"] == i + 1
            ]
            for _ in range(self.CARDS_PER_TIER):
                self._mill_card(key)

        self.observation = self._get_observation()
        assert self.observation_space.contains(self.observation)

        return self.observation

    # -------------------------------------------------------------------------
    # step
    # -------------------------------------------------------------------------

    def step(self, action: int):
        """Execute one action for the current player and advance the turn."""
        assert self.action_space.contains(action), f"Invalid action {action}"

        state = self.state
        player_num = state["current_player"]
        player = state["players"][player_num]
        bank = state["bank"]

        reward = 0.0

        # --- dispatch action --------------------------------------------------
        if action == self.ACT_GOLD:
            self._action_take_gold(player, bank)

        elif self.ACT_PAIR_START <= action < self.ACT_TRIPS_START:
            gem_idx = action - self.ACT_PAIR_START
            gem = self.GEM_TYPES[gem_idx]
            self._action_take_pair(player, bank, gem)

        elif self.ACT_TRIPS_START <= action < self.ACT_CARD_START:
            trip_idx = action - self.ACT_TRIPS_START
            gems = self.TRIPS_COMB[trip_idx]
            self._action_take_trips(player, bank, gems)

        elif self.ACT_CARD_START <= action < self.ACT_PASS:
            card_action_idx = action - self.ACT_CARD_START
            slot = card_action_idx // self.ACTS_PER_CARD
            sub = card_action_idx % self.ACTS_PER_CARD
            tier_idx = slot // self.CARDS_PER_TIER
            col_idx = slot % self.CARDS_PER_TIER
            tier_key = f"t{tier_idx + 1}"
            card = self._get_shop_card(tier_key, col_idx)

            if sub == 0:
                prestige_gained = self._action_buy_card(player, bank, card)
                reward += prestige_gained
                # fill the vacated slot from the pile
                self._fill_slot(tier_key, col_idx)
            elif sub == 1:
                self._action_reserve(player, bank, card, take_gold=False)
                self._fill_slot(tier_key, col_idx)
            elif sub == 2:
                self._action_reserve(player, bank, card, take_gold=True)
                self._fill_slot(tier_key, col_idx)

        elif action == self.ACT_PASS:
            pass  # do nothing

        # --- enforce 10-coin hand limit (discard excess) ----------------------
        self._enforce_coin_limit(player, bank)

        # --- noble visits -----------------------------------------------------
        noble_prestige = self._check_noble_visits(player, player_num)
        reward += noble_prestige

        # --- check end-game trigger / done ------------------------------------
        if player["prestige"] >= 15 and self.last_chance == 0:
            # first player to hit 15 — everyone else gets one more turn
            self.last_chance = 1

        done = False
        if self.last_chance > 0:
            self.last_chance += 1
            if self.last_chance > self.NUM_PLAYERS:
                done = True

        # --- advance turn -----------------------------------------------------
        state["current_player"] = (player_num + 1) % self.NUM_PLAYERS

        self.observation = self._get_observation()

        return self.observation, reward, done, False, {}

    # -------------------------------------------------------------------------
    # action helpers
    # -------------------------------------------------------------------------

    def _action_take_gold(self, player: dict, bank: dict):
        """Take one gold (wild) coin from the bank."""
        if bank["gold"] > 0:
            bank["gold"] -= 1
            player["coins"]["gold"] += 1

    def _action_take_pair(self, player: dict, bank: dict, gem: str):
        """Take 2 coins of the same gem (requires ≥ 4 in bank)."""
        if bank[gem] >= 4:
            bank[gem] -= 2
            player["coins"][gem] += 2

    def _action_take_trips(self, player: dict, bank: dict, gems: tuple):
        """Take 1 coin of each of three different gem types."""
        for gem in gems:
            if bank[gem] > 0:
                bank[gem] -= 1
                player["coins"][gem] += 1

    def _action_buy_card(self, player: dict, bank: dict, card: dict) -> int:
        """
        Buy a card — pay cost after applying income (permanent bonuses),
        using gold as a wild for any shortfall. Returns prestige earned.
        """
        cost = card["cost"]
        gold_needed = 0

        for gem in self.GEM_TYPES:
            effective_cost = max(0, cost.get(gem, 0) - player["income"].get(gem, 0))
            available = player["coins"].get(gem, 0)
            shortfall = max(0, effective_cost - available)
            pay = min(available, effective_cost)

            player["coins"][gem] -= pay
            bank[gem] += pay
            gold_needed += shortfall

        # pay shortfall with gold
        player["coins"]["gold"] -= gold_needed
        bank["gold"] += gold_needed

        # acquire the card
        player["cards"].append(card)
        player["income"][card["engine"]] = player["income"].get(card["engine"], 0) + 1
        player["prestige"] += card.get("prestige", 0)

        return card.get("prestige", 0)

    def _action_reserve(self, player: dict, bank: dict, card: dict, take_gold: bool):
        """Reserve a card into the player's hand (max 3 reserves)."""
        if len(player["reserves"]) >= 3:
            return
        player["reserves"].append(card)
        if take_gold and bank["gold"] > 0:
            bank["gold"] -= 1
            player["coins"]["gold"] += 1

    def _action_buy_reserved(self, player: dict, bank: dict, reserve_idx: int) -> int:
        """Buy a card from the player's own reserve. Returns prestige earned."""
        card = player["reserves"].pop(reserve_idx)
        return self._action_buy_card(player, bank, card)

    # -------------------------------------------------------------------------
    # shop management
    # -------------------------------------------------------------------------

    def _get_shop_card(self, tier_key: str, col_idx: int) -> dict:
        """Return the card at tier / column without removing it."""
        return self.state["cards"][tier_key]["revealed"][col_idx]

    def _fill_slot(self, tier_key: str, col_idx: int):
        """Remove the card at col_idx and mill a replacement if available."""
        tier = self.state["cards"][tier_key]
        tier["revealed"].pop(col_idx)
        if tier["pile"]:
            new_card = tier["pile"].pop()
            tier["revealed"].insert(col_idx, new_card)

    def _mill_card(self, key: str):
        """Move the top card from a tier's pile to its revealed list."""
        top_card = self.state["cards"][key]["pile"].pop()
        self.state["cards"][key]["revealed"].append(top_card)

    # -------------------------------------------------------------------------
    # noble logic
    # -------------------------------------------------------------------------

    def _check_noble_visits(self, player: dict, player_num: int) -> int:
        """
        A noble visits if the player's income meets the noble's cost.
        If multiple nobles qualify, the first one (arbitrary) is chosen.
        Returns prestige gained from noble(s).
        """
        prestige = 0
        visited_indices = []

        for i, noble in enumerate(self.state["nobles"]):
            qualifies = all(
                player["income"].get(gem, 0) >= required
                for gem, required in noble["cost"].items()
                if required > 0
            )
            if qualifies:
                visited_indices.append(i)
                break  # only one noble per turn per standard rules

        for i in reversed(visited_indices):
            noble = self.state["nobles"].pop(i)
            player["nobles"].append(noble)
            player["prestige"] += noble.get("prestige", 3)
            prestige += noble.get("prestige", 3)

        return prestige

    # -------------------------------------------------------------------------
    # coin limit enforcement
    # -------------------------------------------------------------------------

    def _enforce_coin_limit(self, player: dict, bank: dict, limit: int = 10):
        """
        If the player holds more than `limit` coins total, they must discard
        down to the limit. This implementation discards greedily from the
        most-common gem first (a heuristic; real play uses player choice).
        """
        total = sum(player["coins"].values())
        if total <= limit:
            return

        excess = total - limit
        # sort gems by count descending so we discard the most-held gems first
        gem_order = sorted(
            self.GEM_TYPES, key=lambda g: player["coins"][g], reverse=True
        )
        for gem in gem_order:
            if excess <= 0:
                break
            discard = min(excess, player["coins"][gem])
            player["coins"][gem] -= discard
            bank[gem] += discard
            excess -= discard

        # discard gold last
        if excess > 0:
            discard = min(excess, player["coins"]["gold"])
            player["coins"]["gold"] -= discard
            bank["gold"] += discard

    # -------------------------------------------------------------------------
    # action mask
    # -------------------------------------------------------------------------

    def action_mask(self) -> np.ndarray:
        """
        Return a boolean array of shape (action_space.n,) indicating which
        actions are legal for the current player. Useful for masked policies
        in MARL training.
        """
        mask = np.zeros(self.action_space.n, dtype=bool)
        state = self.state
        player = state["players"][state["current_player"]]
        bank = state["bank"]

        # --- take gold --------------------------------------------------------
        if bank["gold"] > 0:
            mask[self.ACT_GOLD] = True

        # --- take pair --------------------------------------------------------
        for g_idx, gem in enumerate(self.GEM_TYPES):
            if bank[gem] >= 4:
                mask[self.ACT_PAIR_START + g_idx] = True

        # --- take three -------------------------------------------------------
        for t_idx, trip in enumerate(self.TRIPS_COMB):
            if all(bank[g] > 0 for g in trip):
                mask[self.ACT_TRIPS_START + t_idx] = True

        # --- card actions -----------------------------------------------------
        for tier_idx in range(self.NUM_TIERS):
            tier_key = f"t{tier_idx + 1}"
            revealed = state["cards"][tier_key]["revealed"]
            for col_idx in range(self.CARDS_PER_TIER):
                slot = tier_idx * self.CARDS_PER_TIER + col_idx
                base = self.ACT_CARD_START + slot * self.ACTS_PER_CARD

                if col_idx >= len(revealed):
                    # slot is empty — no actions available
                    continue

                card = revealed[col_idx]

                # sub-action 0: buy
                if self._can_afford(player, card):
                    mask[base + 0] = True

                # sub-action 1: reserve (no gold)
                if len(player["reserves"]) < 3:
                    mask[base + 1] = True

                # sub-action 2: reserve + take gold
                if len(player["reserves"]) < 3 and bank["gold"] > 0:
                    mask[base + 2] = True

        # --- pass is always legal ---------------------------------------------
        mask[self.ACT_PASS] = True

        return mask

    def _can_afford(self, player: dict, card: dict) -> bool:
        """Return True if the player can pay for the card (using income + coins + gold)."""
        gold_available = player["coins"].get("gold", 0)
        shortfall = 0
        for gem in self.GEM_TYPES:
            effective_cost = max(
                0, card["cost"].get(gem, 0) - player["income"].get(gem, 0)
            )
            shortfall += max(0, effective_cost - player["coins"].get(gem, 0))
        return shortfall <= gold_available

    # -------------------------------------------------------------------------
    # legal action list (convenience)
    # -------------------------------------------------------------------------

    def legal_actions(self) -> list[int]:
        """Return a list of legal action indices for the current player."""
        return list(np.where(self.action_mask())[0])

    # -------------------------------------------------------------------------
    # observation
    # -------------------------------------------------------------------------

    def _get_observation(self) -> dict:
        state = self.state
        GEM_TYPES = self.GEM_TYPES

        player_num = state["current_player"]
        player = state["players"][player_num]
        opponents = [p for i, p in enumerate(state["players"]) if i != player_num]
        bank = state["bank"]

        # Build a flat shop list: always NUM_TIERS * CARDS_PER_TIER slots.
        # Empty slots are filled with a zero sentinel card.
        sentinel_card = {
            "engine": GEM_TYPES[0],
            "cost": {g: 0 for g in GEM_TYPES},
            "prestige": 0,
        }
        shop = []
        for tier in state["cards"].values():
            revealed = tier["revealed"]
            for i in range(self.CARDS_PER_TIER):
                shop.append(revealed[i] if i < len(revealed) else sentinel_card)

        observation = {
            "player_throughput": np.array(
                [player["income"].get(g, 0) for g in GEM_TYPES], dtype=np.int32
            ),
            "player_gem_coins": np.array(
                [player["coins"].get(g, 0) for g in GEM_TYPES], dtype=np.int32
            ),
            "player_gold_coins": np.array(
                [player["coins"].get("gold", 0)], dtype=np.int32
            ),
            "player_reserves": np.array([len(player["reserves"])], dtype=np.int32),
            "player_prestige": np.array([player["prestige"]], dtype=np.int32),
            "opponents_throughput": np.array(
                [[p["income"].get(g, 0) for g in GEM_TYPES] for p in opponents],
                dtype=np.int32,
            ),
            "opponents_gem_coins": np.array(
                [[p["coins"].get(g, 0) for g in GEM_TYPES] for p in opponents],
                dtype=np.int32,
            ),
            "opponents_gold_coins": np.array(
                [p["coins"].get("gold", 0) for p in opponents], dtype=np.int32
            ),
            "opponents_reserves": np.array(
                [len(p["reserves"]) for p in opponents], dtype=np.int32
            ),
            "opponents_prestige": np.array(
                [p["prestige"] for p in opponents], dtype=np.int32
            ),
            "shop_throughput": np.array(
                [GEM_TYPES.index(card["engine"]) for card in shop], dtype=np.int32
            ),
            "shop_cost": np.array(
                [[card["cost"].get(gem, 0) for gem in GEM_TYPES] for card in shop],
                dtype=np.int32,
            ),
            "shop_prestige": np.array(
                [card["prestige"] for card in shop], dtype=np.int32
            ),
            "nobles_cost": np.array(
                [
                    [noble["cost"].get(gem, 0) for gem in GEM_TYPES]
                    for noble in state["nobles"]
                ],
                dtype=np.int32,
            ),
            "bank_gems": np.array([bank.get(g, 0) for g in GEM_TYPES], dtype=np.int32),
            "bank_gold": np.array([bank.get("gold", 0)], dtype=np.int32),
        }

        return observation

    # -------------------------------------------------------------------------
    # initial state
    # -------------------------------------------------------------------------

    def _get_initial_state(self) -> dict:
        state = {
            "current_player": 0,
            "last_chance": False,
            "players": [
                {
                    "coins": {**{gem: 0 for gem in self.GEM_TYPES}, "gold": 0},
                    "income": {gem: 0 for gem in self.GEM_TYPES},
                    "cards": [],
                    "reserves": [],
                    "nobles": [],
                    "prestige": 0,
                }
                for _ in range(self.NUM_PLAYERS)
            ],
            "nobles": self.nobles[: self.NUM_NOBLES],
            "cards": {
                "t3": {"pile": [], "revealed": []},
                "t2": {"pile": [], "revealed": []},
                "t1": {"pile": [], "revealed": []},
            },
            "bank": {**{gem: 7 for gem in self.GEM_TYPES}, "gold": 5},
        }
        return state

    # -------------------------------------------------------------------------
    # human / ASCII rendering
    # -------------------------------------------------------------------------

    def get_human_observation(self) -> dict:
        """
        Return a human-readable copy of the state (card IDs, noble names, etc.)
        safe to serialise to JSON.
        """
        import copy

        obs = copy.deepcopy(self.state)

        for key in obs["cards"]:
            obs["cards"][key] = [card["id"] for card in obs["cards"][key]["revealed"]]

        obs["nobles"] = [noble["name"] for noble in obs["nobles"]]

        for player in obs["players"]:
            player["cards"] = [card["id"] for card in player["cards"]]
            player["reserves"] = [card["id"] for card in player["reserves"]]
            player["nobles"] = [noble["name"] for noble in player["nobles"]]

        return obs

    def get_ascii(self) -> str:
        ansi = self._get_ansi()
        ansi_escape = re.compile(r"\033\[[0-9;]*m")
        return ansi_escape.sub("", ansi)

    def _get_ansi(self) -> str:  # noqa: C901  (original complexity retained)
        state = self.state

        def rotate_costs(costs):
            flat_costs = [[{k: v} for k, v in cost.items() if v] for cost in costs]
            if not any(flat_costs):
                return []
            max_len = max(len(row) for row in flat_costs)
            padded = [row + [None] * (max_len - len(row)) for row in flat_costs]
            return list(zip(*padded))

        colors = {
            "reset": "\033[0m",
            "bold": "\033[1m",
            "under": "\033[4m",
            "gold": "\033[93m",
            "diamond": "\033[97m",
            "ruby": "\033[91m",
            "sapphire": "\033[94m",
            "emerald": "\033[92m",
            "onyx": "\033[90m",
        }

        current_player = f"It's currently player {state['current_player']+1}'s turn."

        players = [
            "".join(
                [
                    (colors["bold"] if i == state["current_player"] else "")
                    + f"{'Player '+str(i+1)+' ('+str(p['prestige'])+')':<16}"
                    + (colors["reset"] if i == state["current_player"] else "")
                    for i, p in enumerate(state["players"])
                ]
            )
        ]
        players.append("".join([f"{'cards':<16}"] * self.NUM_PLAYERS))
        players.append("".join([f"{'nobles':<16}"] * self.NUM_PLAYERS))
        players.append("".join([f"{'reserves':<16}"] * self.NUM_PLAYERS))
        players.append("".join([f"{'coins':<16}"] * self.NUM_PLAYERS))

        bank = (
            "Bank: | "
            + " ".join(
                [
                    colors.get(g, colors["reset"])
                    + "◆" * state["bank"][g]
                    + colors["reset"]
                    for g in ("gold", *self.GEM_TYPES)
                ]
            )
            + " |"
        )

        nobles = " ".join(f"|{n['name'].capitalize():^9}|" for n in state["nobles"])

        costs = [noble["cost"] for noble in state["nobles"]]
        rotated = rotate_costs(costs)

        noble_costs = [
            " ".join(
                [
                    (
                        "| "
                        + colors.get(list(c)[0], colors["reset"])
                        + f"{list(c.values())[0]} "
                        + f"{'♦'*list(c.values())[0]:<5}"
                        + colors["reset"]
                        + " |"
                        if c
                        else "|" + " " * 9 + "|"
                    )
                    for c in row
                ]
            )
            for row in rotated
        ]

        w = self.MAX_CARD_COST // 2 + 1
        shop_header = [
            f" [{len(t['pile']):>2} left]  "
            + " ".join(
                f"|{colors['bold']}{colors['under']}{colors.get(c['engine'], colors['reset'])}{c['id']:<{w}}{('◆'+str(c['prestige'])) if c['prestige'] else '':>{w}}{colors['reset']}|"
                for c in t["revealed"]
            )
            for t in state["cards"].values()
        ]

        shop_costs = []
        for tier in state["cards"].values():
            costs = [card["cost"] for card in tier["revealed"]]
            rotated = rotate_costs(costs)

            text = [
                " " * 12
                + " ".join(
                    [
                        (
                            "|"
                            + colors.get(list(c)[0], colors["reset"])
                            + f"{'♦'*list(c.values())[0]:<{w*2}}"
                            + colors["reset"]
                            + "|"
                            if c
                            else " " * (w + 1) * 2
                        )
                        for c in row
                    ]
                )
                for row in rotated
            ]
            text.append("")
            shop_costs.append(text)

        shop = [item for h, c in zip(shop_header, shop_costs) for item in [h] + c]

        return "\n".join(
            [
                current_player,
                "",
                *players,
                "",
                bank,
                "",
                "Nobles:",
                nobles,
                *noble_costs,
                "",
                "Shop:",
                *shop,
            ]
        )

    def render(self):
        print(self._get_ansi())

    def close(self):
        pass
