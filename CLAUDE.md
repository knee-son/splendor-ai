# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Splendor AI: a Splendor rules engine with bots and a move-ranking "coach" (Python/FastAPI in `backend/`), plus a React/Vite web app to play against them (`frontend-ministry/`). The development machine is Windows: shell scripts are bash (Git Bash), and the venv lives at `backend/venv/Scripts/`.

## Commands

First-time setup: `./run-me-first` from the repo root. It creates `backend/venv`, installs requirements, copies the `.env.example` files and installs the pre-commit hooks.

Backend (run from `backend/`):
- Dev server: `./serve`. This runs uvicorn with reload on port 5000, from `backend/py`.
- Tests: `venv/Scripts/python -I -m pytest tests`
- One test: `venv/Scripts/python -I -m pytest tests/test_engine.py -k <name>`
- CLI game in the terminal: `python py/cli.py --coach`, or `--watch --bots mcts,greedy`
- Asset and data scripts in `py/utils/`: `./runscript <name>`, where name is `downscale_images`, `generate_cards_json` or `grade_card_backs`. Each script exposes `run()` or `main()`.

Frontend (run from `frontend-ministry/`):
- Dev server: `npm run dev`. To use the devtunnel, run `npm run dev -- --port=5174 --mode=tunnel`, which reads `.env.tunnel`.
- Build and typecheck: `npm run build` (runs `tsc -b`, then `vite build`)
- Lint: `npm run lint`
- Tests: `npm test`. One file: `node --test src/lib/drop.test.ts`

`.claude/launch.json` defines `backend` and `frontend` preview servers.

Pre-commit runs black and isort (black profile) on `backend/`, and prettier on `frontend-ministry/`.

## Deployment

- Backend: Render, configured in `render.yaml` (free plan, `requirements-prod.txt`). Allowed CORS origins come from the `FRONTEND_ORIGINS` env var; localhost on any port is always allowed.
- Frontend: Vercel project `frontend-ministry`, which is linked locally in `frontend-ministry/.vercel`. Pushing does **not** deploy. Deploy by hand with `vercel --prod --yes` from `frontend-ministry/`. Production is https://play-splendor-ai.vercel.app. `vercel.json` rewrites every path to `index.html` so SPA routes work.

## Architecture

### Backend (`backend/py`)

The import root is `backend/py`. `serve.py` imports `game.*` and `core.*`, and `tests/conftest.py` puts that directory on `sys.path` the same way.

- `game/engine.py` is the source of truth for the rules. It is pure Python with no dependencies, and everything else builds on it. Actions are plain JSON-able dicts (`take3`, `take2`, `buy`, `buy_reserved`, `reserve`, `reserve_deck`, `discard`, `pass`; the docstring at the top documents them). `action_key()` turns an action into a stable string id such as `buy:2:0` or `reserve_deck:1`. `Game.legal_actions()`, `step()` and `to_dict(viewer)` drive everything else. `to_dict` hides the cards that other players reserved blind. Card and noble data load from `backend/metadata/*.json` when the module is imported. `MAX_TURNS` makes sure games between bots always end.
- `game/ai.py` has the bots, `BOT_KINDS = random | greedy | mcts`. `greedy` is a one-ply heuristic. `mcts` runs flat UCB1 over greedy's candidate moves, with determinised decks and greedy rollouts. `coach()` uses the same search to rank the human's moves with estimated win chances. The UI's names for the bots are Peasant (random), Knight (greedy) and Nightmare (mcts). The README's older names are Apprentice, Merchant and Grandmaster.
- `game/splendor_env.py` is a Gymnasium env over a fixed 72-action table (`ACTIONS`, `ACTION_INDEX`), with action masks and flat observations from `encode()`. It is meant for future RL training and isn't used by the web app.
- `serve.py` is the FastAPI app. Games are `Session` objects kept **in memory** in `sessions`, at most `MAX_GAMES`, so they are lost when the server restarts. Each response is a "view": `{id, seats, state, legal: [action_key…], log}`. The server never moves bots on its own. The client calls `POST /api/games/{id}/bot` once per bot move, and the bot runs in `asyncio.to_thread` under the session lock. `/ws/arena` streams endless games between bots.

### Frontend (`frontend-ministry/src`)

The stack is React 19, react-router, and Tailwind v4 through `@tailwindcss/vite`. The `@` alias points to `src`.

- `lib/splendor.ts` holds the types that mirror the backend's view, the image asset maps, seat and bot display info, and the `api` client. The backend URL comes from `VITE_HTTP_URL`, and the WebSocket base URL from `VITE_WEBSOCKET_URL`.
- `pages/PlayPage.tsx` runs a game. It treats the server's `legal` set of action keys as the only source of what is legal, and calls the bot endpoint in a loop while a bot seat is to move. Card selection, gem picking and drag-and-drop all build actions and check them against `legal`.
- `lib/flights.ts` compares two consecutive states (`planFlights`) and returns the animations for a move. `components/game/FlightLayer.tsx` plays them. Their start and end points are DOM elements tagged with `data-fly="…"` keys, such as `bank:ruby`, `deck:2`, `hand-reserved:0` and `noble:<name>`. Keep those attributes when you restructure markup.
- `lib/drop.ts` decides what dropping a market card on the player's area does. `lib/touchDrag.ts` adds touch dragging, because mobile browsers don't fire HTML5 drag-and-drop for touch. A source (`useTouchDrag`) broadcasts a `touchdrag` window event, and drop targets (`useTouchDrop`) hit-test against it.
- Frontend tests run under plain `node --test` with Node's built-in TypeScript type stripping. Modules under test must therefore import with `.ts` extensions and must not pull in image assets. That is why `flights.ts` keeps its own `TOKEN_LIST` instead of importing from `splendor.ts`.

## Data

`backend/metadata/cards.json` is generated from `cards_minified.json` with `./runscript generate_cards_json`. The source is a Scribd Splendor card list.
