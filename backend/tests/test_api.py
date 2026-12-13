from fastapi.testclient import TestClient
from serve import app

client = TestClient(app)


def test_full_game_flow_against_bots():
    r = client.post("/api/games", json={"seats": ["human", "greedy"], "seed": 3})
    assert r.status_code == 200
    view = r.json()
    gid = view["id"]
    assert view["state"]["current"] == 0 and view["legal"]

    # illegal move rejected
    bad = client.post(
        f"/api/games/{gid}/action",
        json={"action": {"type": "buy", "tier": 3, "slot": 0}},
    )
    assert bad.status_code == 400

    # bot can't move on the human's turn
    assert client.post(f"/api/games/{gid}/bot").status_code == 409

    advice = client.get(f"/api/games/{gid}/coach?budget=0.2").json()
    assert advice["moves"]

    for _ in range(400):
        view = client.get(f"/api/games/{gid}").json()
        st = view["state"]
        if st["phase"] == "over":
            break
        if view["seats"][st["current"]] == "human":
            action = client.get(f"/api/games/{gid}/coach?budget=0.1").json()["moves"][
                0
            ]["action"]
            r = client.post(f"/api/games/{gid}/action", json={"action": action})
        else:
            r = client.post(f"/api/games/{gid}/bot")
        assert r.status_code == 200, r.text
    assert view["state"]["phase"] == "over"
    assert view["state"]["winners"]


def test_arena_streams_moves():
    with client.websocket_connect("/ws/arena") as ws:
        ws.send_json({"cmd": "start", "seats": ["greedy", "random"], "delay": 0})
        assert ws.receive_json()["type"] == "new_game"
        msg = ws.receive_json()
        assert msg["type"] == "move" and "state" in msg
        ws.send_json({"cmd": "stop"})
