## Splendor AI
I've been losing too much on this game. So I came up with the idea of training AI to train me to get better at Splendor.

### Tech Stack
- VITE React on TypeScript for frontend.
- FastAPI for communicating with the backend.
- Homebrew my own ORM and auth (?) if I'd like to deploy this for HvH or HvM.
- Use Gymnasium API to set up the game environment.
- CNN would be the initial model for the AI. Would venture to other models if it goes well.

### What's in here
- **Rules engine** (`backend/py/game/engine.py`): the full Splendor ruleset for 2-4 players, with tests in `backend/tests`.
- **Bots** (`backend/py/game/ai.py`): `random` (Apprentice), `greedy` (Merchant, heuristics), `mcts` (Grandmaster, Monte Carlo search with paired rollouts).
- **AI coach**: ranks your candidate moves with estimated win chances, and grades your play at the end of each game.
- **Gym env** (`backend/py/game/splendor_env.py`): fixed 72-action table with action masks and flat observations, ready for RL training.
- **Web app** (`frontend-ministry/`): play vs bots or friends (hot-seat), live coach, end-of-game report, a bot-vs-bot Arena, and a card gallery.
- **CLI**: `python backend/py/cli.py --coach` (or `--watch --bots mcts,greedy`).

### Roadmap
- [x] import Splendor cards and nobles data
    - [x] cross-check cards with visuals
- [x] compose game structure and rules
- [x] compose game API
- [x] baseline AI (heuristic + MCTS) and coach
- [x] unit tests (`cd backend && venv/Scripts/python -I -m pytest tests`)
- [ ] train a neural model on `SplendorEnv` (e.g. MaskablePPO) and plug it in as a bot

## buildout

### Very first thing to do before starting:
- please run `./run-me-first` to install stuff for first time use.

### on `backend/`
- run using `./serve`

### on `frontend-ministry/`
- run using `npm run dev`
- you can also port forward, but with this config: `npm run dev -- --port=5174 --mode=tunnel`

## cards_minified.json
### source https://www.scribd.com/document/534963546/Splendor-Card-List-With-Pics
### conversion
**cards_minified.json** >> `./runscript generate_cards_json` (from `backend/`) > **cards.json**

## helper app
### websocat
- https://github.com/vi/websocat/releases
- sniff data (example):
  - ./websocat.exe ws://localhost:5000/ws/train
