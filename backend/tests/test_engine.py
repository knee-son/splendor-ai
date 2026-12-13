import random

import pytest
from game.ai import choose_action, coach, play_game
from game.engine import GEMS, GOLD, Game, IllegalAction, action_key


def total_tokens(g: Game) -> dict:
    out = dict(g.bank)
    for p in g.players:
        for t, n in p["tokens"].items():
            out[t] += n
    return out


@pytest.mark.parametrize("n,supply", [(2, 4), (3, 5), (4, 7)])
def test_setup_scales_with_player_count(n, supply):
    g = Game(num_players=n, seed=1)
    assert all(g.bank[gem] == supply for gem in GEMS)
    assert g.bank[GOLD] == 5
    assert len(g.nobles) == n + 1
    assert all(len([c for c in g.market[t] if c]) == 4 for t in (1, 2, 3))


def test_take_two_requires_four_in_bank():
    g = Game(num_players=2, seed=0)  # 4 of each in bank
    assert g.is_legal({"type": "take2", "gem": "ruby"})
    g.step({"type": "take2", "gem": "ruby"})
    g.step({"type": "take3", "gems": ["diamond", "sapphire", "emerald"]})
    assert g.bank["ruby"] == 2
    assert not g.is_legal({"type": "take2", "gem": "ruby"})


def test_illegal_action_raises_and_does_not_mutate():
    g = Game(num_players=4, seed=0)
    before = g.to_dict()
    with pytest.raises(IllegalAction):
        g.step({"type": "buy", "tier": 3, "slot": 0})
    assert g.to_dict() == before


def test_reserve_grants_gold_and_refills_market():
    g = Game(num_players=4, seed=3)
    card = g.market[2][1]
    deck_before = len(g.decks[2])
    g.step({"type": "reserve", "tier": 2, "slot": 1})
    p = g.players[0]
    assert p["reserved"] == [card]
    assert p["tokens"][GOLD] == 1
    assert g.market[2][1] is not None and g.market[2][1] != card
    assert len(g.decks[2]) == deck_before - 1


def test_blind_reserve_is_hidden_from_opponents():
    g = Game(num_players=2, seed=3)
    g.step({"type": "reserve_deck", "tier": 3})
    assert g.to_dict(viewer=1)["players"][0]["reserved"][0] == {
        "hidden": True,
        "tier": 3,
    }
    assert "id" in g.to_dict(viewer=0)["players"][0]["reserved"][0]


def test_buy_uses_bonuses_then_gems_then_gold():
    g = Game(num_players=2, seed=5)
    p = g.players[0]
    card = g.market[1][0]
    # hand the player exactly-enough resources: half via bonuses, rest via gold
    for gem, n in card["cost"].items():
        p["bonuses"][gem] = n // 2
        g.bank[GOLD] -= 0
    p["tokens"][GOLD] = sum(n - n // 2 for n in card["cost"].values())
    g.bank[GOLD] -= p["tokens"][GOLD]
    before = total_tokens(g)
    g.step({"type": "buy", "tier": 1, "slot": 0})
    assert p["cards"][-1] == card
    assert p["tokens"][GOLD] == 0
    assert total_tokens(g) == before  # conservation


def test_ten_token_limit_forces_discard():
    g = Game(num_players=2, seed=1)
    p = g.players[0]
    p["tokens"].update({"diamond": 3, "sapphire": 3, "emerald": 2})
    for gem in ("diamond", "sapphire", "emerald"):
        g.bank[gem] -= p["tokens"][gem]
    g.step({"type": "take3", "gems": ["ruby", "onyx", "diamond"]})  # 11 tokens
    assert g.phase == "discard" and g.current == 0
    assert all(a["type"] == "discard" for a in g.legal_actions())
    g.step({"type": "discard", "gem": "diamond"})
    assert g.phase == "play" and g.current == 1
    assert Game.token_count(p) == 10


def test_noble_visits_when_bonuses_meet_cost():
    g = Game(num_players=2, seed=2)
    noble = g.nobles[0]
    p = g.players[0]
    p["bonuses"] = dict(noble["cost"])
    g.step({"type": "take3", "gems": ["diamond", "sapphire", "emerald"]})
    assert noble in p["nobles"] and noble not in g.nobles
    assert p["points"] == noble["prestige"]


def test_final_round_lets_everyone_finish():
    g = Game(num_players=3, seed=4)
    g.current = 1
    g.players[1]["points"] = 15
    g.step(g.legal_actions()[0])  # player 1 triggers
    assert g.final_round and not g.is_over
    g.step(g.legal_actions()[0])  # player 2 still plays
    assert g.is_over  # round complete when play returns to player 0
    assert g.winners == [1]


def test_tie_break_on_fewest_cards():
    g = Game(num_players=2, seed=0)
    g.players[0]["points"] = g.players[1]["points"] = 15
    g.players[0]["cards"] = [{}] * 5
    g.players[1]["cards"] = [{}] * 7
    g._finish()
    assert g.winners == [0]


def test_clone_is_independent():
    g = Game(num_players=4, seed=8)
    c = g.clone()
    c.step(c.legal_actions()[0])
    assert g.turn == 0 and c.turn == 1
    assert g.to_dict() != c.to_dict()


@pytest.mark.parametrize("seed", range(25))
def test_random_games_terminate_and_conserve_tokens(seed):
    rng = random.Random(seed)
    g = Game(num_players=rng.choice([2, 3, 4]), seed=seed)
    start = total_tokens(g)
    seen_cards = set()
    while not g.is_over:
        actions = g.legal_actions()
        assert actions
        assert len({action_key(a) for a in actions}) == len(actions)
        g.step(rng.choice(actions))
        assert total_tokens(g) == start
        assert all(v >= 0 for v in g.bank.values())
        for p in g.players:
            assert all(v >= 0 for v in p["tokens"].values())
            assert len(p["reserved"]) <= 3
    for p in g.players:
        for c in p["cards"]:
            assert c["id"] not in seen_cards
            seen_cards.add(c["id"])


def test_greedy_bot_beats_random():
    wins = 0
    for s in range(10):
        g = play_game(["greedy", "random"], seed=s)
        wins += 0 in g.winners
    assert wins >= 9


def test_coach_returns_ranked_legal_moves():
    g = Game(num_players=3, seed=11)
    advice = coach(g, time_budget=0.2)
    assert 0 <= advice["win_chance"] <= 1
    assert advice["moves"]
    for m in advice["moves"]:
        assert g.is_legal(m["action"])
    assert g.is_legal(choose_action(g, "mcts", time_budget=0.1))
