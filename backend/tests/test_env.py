import numpy as np
from game.splendor_env import ACTIONS, OBS_SIZE, SplendorEnv


def test_env_runs_full_masked_episode():
    env = SplendorEnv(num_players=3, opponent="greedy")
    obs, info = env.reset(seed=4)
    assert obs.shape == (OBS_SIZE,)
    assert env.observation_space.contains(obs)
    rng = np.random.default_rng(0)
    done, total = False, 0.0
    while not done:
        mask = info["action_mask"]
        assert mask.shape == (len(ACTIONS),) and mask.any()
        obs, reward, done, _, info = env.step(int(rng.choice(np.flatnonzero(mask))))
        total += reward
    assert env.game.is_over
