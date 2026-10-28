"""Authenticated SSE bridge: one PostgreSQL LISTEN connection, no periodic lead queries."""
import base64
import hashlib
import hmac
import json
import logging
import math
import os
import queue
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

import psycopg

LOG = logging.getLogger("marketflow.realtime")
CHANNEL = "marketflow_panel_events"
HEARTBEAT = 15
RESOURCES = {"leads", "lead-detail", "propiedades", "agentes"}


def db_connect():
    return psycopg.connect(host=os.getenv("PGHOST", "postgres"), port=os.getenv("PGPORT", "5432"), dbname=os.environ["POSTGRES_DB"], user=os.environ["POSTGRES_USER"], password=os.environ["POSTGRES_PASSWORD"], autocommit=True, connect_timeout=5, application_name="marketflow_realtime", keepalives=1, keepalives_idle=15, keepalives_interval=5, keepalives_count=3)


def verify_token(header, secret, now=None):
    """Same base64url(JSON).HMAC-SHA256 contract as WF-7; no tokens in URLs."""
    if not secret or not header.startswith("Bearer "):
        raise ValueError("Invalid session")
    token = header[7:]
    if len(token) > 4096 or token.count(".") != 1:
        raise ValueError("Invalid session")
    encoded, signature = token.split(".")
    expected = base64.urlsafe_b64encode(hmac.new(secret.encode(), encoded.encode(), hashlib.sha256).digest()).decode().rstrip("=")
    if not hmac.compare_digest(signature, expected):
        raise ValueError("Invalid signature")
    payload = json.loads(base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4)))
    uid, expiry = int(payload["sub"]), float(payload["exp"])
    if uid <= 0 or not math.isfinite(expiry) or expiry <= (time.time() if now is None else now):
        raise ValueError("Expired session")
    return uid, expiry


def active_agent(uid):
    with db_connect() as conn:
        row = conn.execute("SELECT activo FROM agentes WHERE id = %s", (uid,)).fetchone()
        return bool(row and row[0])


def clean_event(payload):
    """Whitelist metadata: never send phone numbers, messages, credentials or row bodies."""
    data = json.loads(payload)
    if data.get("resource") not in RESOURCES or data.get("operation") not in {"INSERT", "UPDATE", "DELETE", "TRUNCATE"}:
        raise ValueError("Invalid event")
    result = {"resource": data["resource"], "operation": data["operation"]}
    for key in ("id", "lead_id"):
        if data.get(key) is not None:
            value = str(data[key])
            if not value.isdecimal() or len(value) > 20:
                raise ValueError("Invalid id")
            result[key] = value
    return result


class Hub:
    def __init__(self):
        self.lock = threading.Lock()
        self.clients = set()
        self.ready = threading.Event()

    def subscribe(self):
        client = queue.Queue(maxsize=256)
        with self.lock:
            if len(self.clients) >= 200:
                raise RuntimeError("Too many clients")
            self.clients.add(client)
        return client

    def unsubscribe(self, client):
        with self.lock:
            self.clients.discard(client)

    def publish(self, event, data):
        with self.lock:
            clients = tuple(self.clients)
        for client in clients:
            try:
                client.put_nowait((event, data))
            except queue.Full:
                # A slow client receives a reset, never a silently incomplete event history.
                while True:
                    try:
                        client.get_nowait()
                    except queue.Empty:
                        break
                try:
                    client.put_nowait(("reset", {}))
                except queue.Full:
                    pass

    def listen(self):
        delay = 1
        while True:
            try:
                with db_connect() as conn:
                    conn.execute("LISTEN marketflow_panel_events")
                    self.ready.set()
                    self.publish("reset", {})
                    delay = 1
                    LOG.info("PostgreSQL event listener connected")
                    # This connection is dedicated to notifications: no queries or open transactions.
                    for notification in conn.notifies():
                        try:
                            self.publish("change", clean_event(notification.payload))
                        except (ValueError, TypeError, KeyError):
                            LOG.warning("Ignored invalid event metadata")
            except Exception as error:
                self.ready.clear()
                self.publish("unavailable", {})
                LOG.warning("Event listener disconnected (%s); retrying", type(error).__name__)
                time.sleep(delay)
                delay = min(delay * 2, 30)


HUB = Hub()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format, *args):
        # Do not log request paths, headers or tokens.
        pass

    def reply(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def emit(self, event, data):
        self.wfile.write(("event: " + event + "\ndata: " + json.dumps(data, separators=(",", ":")) + "\n\n").encode())
        self.wfile.flush()

    def do_GET(self):
        path = urlsplit(self.path)
        if path.path == "/health":
            return self.reply(200 if HUB.ready.is_set() else 503, {"ready": HUB.ready.is_set()})
        if path.path != "/api/events" or path.query:
            return self.reply(404, {"error": "Not found"})
        try:
            uid, expiry = verify_token(self.headers.get("Authorization", ""), os.getenv("PANEL_API_KEY", ""))
        except (ValueError, KeyError, TypeError, UnicodeError):
            return self.reply(401, {"error": "Session expired or invalid"})
        except Exception:
            return self.reply(503, {"error": "Event service unavailable"})
        if not HUB.ready.is_set():
            return self.reply(503, {"error": "Event listener reconnecting"})
        try:
            client = HUB.subscribe()
        except RuntimeError:
            return self.reply(503, {"error": "Event service busy"})
        self.close_connection = True
        try:
            # Subscribe before reading account state: a concurrent revocation is either
            # observed by this SELECT or already queued for this connection.
            try:
                if not active_agent(uid):
                    return self.reply(401, {"error": "Session expired or invalid"})
            except Exception:
                return self.reply(503, {"error": "Event service unavailable"})
            self.connection.settimeout(20)
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache, no-transform")
            self.send_header("X-Accel-Buffering", "no")
            self.send_header("Connection", "close")
            self.end_headers()
            self.emit("ready", {})
            while True:
                if time.time() >= expiry:
                    self.emit("auth-expired", {})
                    break
                if not HUB.ready.is_set():
                    self.emit("unavailable", {})
                    break
                try:
                    event, data = client.get(timeout=min(HEARTBEAT, max(0.1, expiry - time.time())))
                except queue.Empty:
                    self.wfile.write(b": keepalive\n\n")
                    self.wfile.flush()
                    continue
                # Account changes revoke access immediately; reset also closes the gap after a DB outage.
                if event == "reset" or (data.get("resource") == "agentes" and (data.get("id") == str(uid) or data.get("operation") == "TRUNCATE")):
                    if not active_agent(uid):
                        self.emit("auth-expired", {})
                        break
                self.emit(event, data)
                if event == "unavailable":
                    break
        except (BrokenPipeError, ConnectionResetError, TimeoutError, OSError):
            pass
        except Exception:
            LOG.warning("SSE client closed after an event service error")
        finally:
            HUB.unsubscribe(client)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(name)s %(levelname)s %(message)s")
    if not os.getenv("PANEL_API_KEY"):
        raise SystemExit("PANEL_API_KEY is required")
    threading.Thread(target=HUB.listen, daemon=True).start()
    server = ThreadingHTTPServer(("0.0.0.0", int(os.getenv("PORT", "5680"))), Handler)
    server.daemon_threads = True
    server.serve_forever()
