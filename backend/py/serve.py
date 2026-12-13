"""
Splendor AI backend.

REST
    GET  /cards, /nobles                  raw metadata
    POST /api/games                       {"seats": ["human", "mcts", ...], "seed": 1}
    GET  /api/games/{id}                  current view
    POST /api/games/{id}/action           {"action": {...}}  (human seat to move)
    POST /api/games/{id}/bot              let the bot whose turn it is move once
    GET  /api/games/{id}/coach?budget=1   ranked suggestions + win chance

WebSocket
    /ws/arena   send {"cmd": "start", "seats": [...], "delay": 0.4}
                     {"cmd": "speed", "delay": 0.1} | {"cmd": "stop"}
                receive move / game_over messages with full state + running tally
"""

import asyncio
import json
import os
import random
import uuid
from collections import Counter

from core.url_manager import FRONTEND_TUNNEL_URL
from fastapi import Body, FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from game.ai import BOT_KINDS, choose_action, coach
from game.engine import METADATA_DIR, Game, IllegalAction, action_key, describe_action

SEAT_KINDS = ("human", *BOT_KINDS)
BOT_THINK_TIME = {"random": 0.0, "greedy": 0.0, "mcts": 0.7}
MAX_GAMES = 200

app = FastAPI(title="Splendor AI")

# extra allowed origins: the dev tunnel plus FRONTEND_ORIGINS (comma-separated,
# e.g. the deployed frontend's URL)
origins = [
    o.strip().rstrip("/")
    for o in os.getenv("FRONTEND_ORIGINS", "").split(",")
    if o.strip()
]
if FRONTEND_TUNNEL_URL:
    origins.append(FRONTEND_TUNNEL_URL)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------------------------------
# metadata (kept for the card / noble gallery pages)
# --------------------------------------------------------------------------


@app.get("/cards")
async def get_cards():
    with open(METADATA_DIR / "cards.json") as f:
        return json.load(f)


@app.get("/nobles")
async def get_nobles():
    with open(METADATA_DIR / "nobles.json") as f:
        return json.load(f)


@app.get("/setup")
async def setup_board():
    """Legacy: a fresh 4-player board."""
    return {"state": Game(4).to_dict()}


# --------------------------------------------------------------------------
# game sessions
# --------------------------------------------------------------------------


class Session:
    def __init__(self, seats: list[str], seed: int | None):
        self.id = uuid.uuid4().hex[:10]
        self.seats = seats
        self.game = Game(num_players=len(seats), seed=seed)
        self.rng = random.Random(seed)
        self.log: list[dict] = []
        self.lock = asyncio.Lock()

    def viewer(self) -> int:
        if self.seats[self.game.current] == "human":
            return self.game.current
        return self.seats.index("human") if "human" in self.seats else 0

    def apply(self, action: dict) -> dict:
        g = self.game
        label = describe_action(g, action)
        event = g.step(action)
        entry = {
            "turn": event["turn"],
            "player": event["player"],
            "label": label,
            "action": action,
        }
        for k in ("card", "noble", "final_round", "game_over", "winners", "gold"):
            if k in event:
                entry[k] = event[k]
        self.log.append(entry)
        return entry

    def view(self) -> dict:
        g = self.game
        return {
            "id": self.id,
            "seats": self.seats,
            "state": g.to_dict(viewer=self.viewer()),
            "legal": [action_key(a) for a in g.legal_actions()],
            "log": self.log[-60:],
        }


sessions: dict[str, Session] = {}


def get_session(game_id: str) -> Session:
    s = sessions.get(game_id)
    if not s:
        raise HTTPException(404, "game not found")
    return s


def validate_seats(seats: list[str]) -> list[str]:
    if not 2 <= len(seats) <= 4:
        raise HTTPException(400, "need 2-4 seats")
    bad = [s for s in seats if s not in SEAT_KINDS]
    if bad:
        raise HTTPException(400, f"unknown seat kinds {bad}; use {SEAT_KINDS}")
    return seats


@app.post("/api/games")
async def create_game(body: dict = Body(...)):
    seats = validate_seats(body.get("seats") or ["human", "mcts", "greedy", "greedy"])
    session = Session(seats, body.get("seed"))
    if len(sessions) >= MAX_GAMES:
        sessions.pop(next(iter(sessions)))
    sessions[session.id] = session
    return session.view()


@app.get("/api/games/{game_id}")
async def read_game(game_id: str):
    return get_session(game_id).view()


@app.post("/api/games/{game_id}/action")
async def human_action(game_id: str, body: dict = Body(...)):
    s = get_session(game_id)
    async with s.lock:
        if s.seats[s.game.current] != "human":
            raise HTTPException(409, "not a human's turn")
        try:
            entry = s.apply(body["action"])
        except (IllegalAction, KeyError, TypeError) as e:
            raise HTTPException(400, str(e))
        return {**s.view(), "event": entry}


@app.post("/api/games/{game_id}/bot")
async def bot_move(game_id: str):
    s = get_session(game_id)
    async with s.lock:
        g = s.game
        if g.is_over:
            raise HTTPException(409, "game over")
        kind = s.seats[g.current]
        if kind == "human":
            raise HTTPException(409, "human to move")
        action = await asyncio.to_thread(
            choose_action, g, kind, s.rng, BOT_THINK_TIME[kind]
        )
        entry = s.apply(action)
        return {**s.view(), "event": entry}


@app.get("/api/games/{game_id}/coach")
async def get_coach(game_id: str, budget: float = 1.0):
    s = get_session(game_id)
    if s.game.is_over:
        raise HTTPException(409, "game over")
    snapshot = s.game.clone()
    return await asyncio.to_thread(coach, snapshot, min(max(budget, 0.1), 3.0), 6)


# --------------------------------------------------------------------------
# arena: endless bot-vs-bot streaming
# --------------------------------------------------------------------------


@app.websocket("/ws/arena")
async def arena(ws: WebSocket):
    await ws.accept()
    ctl = {
        "running": False,
        "delay": 0.4,
        "seats": ["mcts", "greedy", "greedy", "random"],
    }
    runner: asyncio.Task | None = None

    async def run():
        tally: Counter = Counter()
        games = 0
        rng = random.Random()
        while ctl["running"]:
            seats = list(ctl["seats"])
            s = Session(seats, rng.randrange(1 << 30))
            await ws.send_json({"type": "new_game", "game": games + 1, **s.view()})
            while not s.game.is_over and ctl["running"]:
                g = s.game
                kind = seats[g.current]
                think = min(BOT_THINK_TIME[kind], 0.25)
                action = await asyncio.to_thread(choose_action, g, kind, s.rng, think)
                entry = s.apply(action)
                await ws.send_json({"type": "move", "event": entry, **s.view()})
                await asyncio.sleep(ctl["delay"])
            if not s.game.is_over:
                break
            games += 1
            for w in s.game.winners:
                tally[w] += 1 / len(s.game.winners)
            await ws.send_json(
                {
                    "type": "game_over",
                    "games": games,
                    "winners": s.game.winners,
                    "scores": [p["points"] for p in s.game.players],
                    "tally": [tally[i] for i in range(len(seats))],
                    "seats": seats,
                }
            )
            await asyncio.sleep(max(1.5, ctl["delay"] * 3))

    try:
        while True:
            msg = await ws.receive_json()
            cmd = msg.get("cmd")
            if cmd == "start":
                seats = msg.get("seats") or ctl["seats"]
                if not 2 <= len(seats) <= 4 or any(k not in BOT_KINDS for k in seats):
                    await ws.send_json({"type": "error", "error": "bad seats"})
                    continue
                ctl["seats"] = seats
                ctl["delay"] = float(msg.get("delay", ctl["delay"]))
                if runner:
                    ctl["running"] = False
                    runner.cancel()
                ctl["running"] = True
                runner = asyncio.create_task(run())
            elif cmd == "speed":
                ctl["delay"] = max(0.0, min(float(msg.get("delay", 0.4)), 3.0))
            elif cmd == "stop":
                ctl["running"] = False
                if runner:
                    runner.cancel()
                    runner = None
                await ws.send_json({"type": "stopped"})
    except WebSocketDisconnect:
        pass
    finally:
        ctl["running"] = False
        if runner:
            runner.cancel()
