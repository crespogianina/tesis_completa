"""Checks the running SSE bridge using a TEMP table; no real leads, emails or messages."""
import base64
import hashlib
import hmac
import http.client
import json
import os
import time
from server import db_connect


def connect(path="/api/events", token=None):
    client = http.client.HTTPConnection("127.0.0.1", 5680, timeout=5)
    client.request("GET", path, headers={"Authorization": "Bearer " + token} if token else {})
    return client, client.getresponse()


def frame(response):
    event, data = "message", []
    while True:
        raw = response.readline()
        if not raw: raise EOFError("SSE connection closed before the expected event")
        line = raw.decode().rstrip("\r\n")
        if not line:
            if data:
                return event, json.loads("\n".join(data))
            continue
        if line.startswith("event:"): event = line[6:].strip()
        if line.startswith("data:"): data.append(line[5:].strip())


client, response = connect()
assert response.status == 401, "Unauthenticated streams must be rejected"
response.read(); client.close()
with db_connect() as db:
    row = db.execute("SELECT id FROM agentes WHERE activo ORDER BY id LIMIT 1").fetchone()
    assert row, "An active panel account is required for this integration test"
    payload = base64.urlsafe_b64encode(json.dumps({"sub": row[0], "exp": time.time() + 120, "rol": "agente"}).encode()).decode().rstrip("=")
    signature = base64.urlsafe_b64encode(hmac.new(os.environ["PANEL_API_KEY"].encode(), payload.encode(), hashlib.sha256).digest()).decode().rstrip("=")
    session = payload + "." + signature
    client, response = connect(token=session)
    assert response.status == 200 and response.getheader("Content-Type").startswith("text/event-stream")
    assert frame(response)[0] == "ready"
    with db_connect() as observer:
        observer.execute("LISTEN marketflow_panel_events")
        db.execute("CREATE TEMP TABLE mf_realtime_probe (id bigint)")
        db.execute("CREATE TRIGGER probe_event AFTER INSERT ON mf_realtime_probe FOR EACH ROW EXECUTE FUNCTION public.marketflow_panel_notify('propiedades')")
        db.execute("BEGIN")
        db.execute("INSERT INTO mf_realtime_probe VALUES (0)")
        db.execute("ROLLBACK")
        assert list(observer.notifies(timeout=0.3, stop_after=1)) == [], "ROLLBACK must not emit events"
        db.execute("INSERT INTO mf_realtime_probe VALUES (0)")
        events = list(observer.notifies(timeout=3, stop_after=1))
        assert events and json.loads(events[0].payload)["resource"] == "propiedades"
    event, data = frame(response)
    assert event == "change" and data == {"resource": "propiedades", "operation": "INSERT", "id": "0"}, "Committed change must reach the SSE subscriber"
    client.close()
    # Reconnection always requests a complete snapshot, rather than claiming to replay missed events.
    client, response = connect(token=session)
    assert response.status == 200 and frame(response)[0] == "ready"
    client.close()
print("Integration OK: auth, SSE ready, rollback silence, committed trigger notification, metadata and reconnection. No application rows changed.")
