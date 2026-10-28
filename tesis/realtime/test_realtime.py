"""Run inside the realtime container; no network or application data is changed."""
import base64
import hashlib
import hmac
import json
import queue
import unittest
from server import Hub, clean_event, verify_token


def token(payload, secret="unit-test-key"):
    data = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    signature = base64.urlsafe_b64encode(hmac.new(secret.encode(), data.encode(), hashlib.sha256).digest()).decode().rstrip("=")
    return "Bearer " + data + "." + signature


class RealtimeTests(unittest.TestCase):
    def test_signed_session_and_expiry(self):
        self.assertEqual(verify_token(token({"sub": 7, "exp": 200}), "unit-test-key", now=100), (7, 200))
        for payload in ({"sub": 7, "exp": 100}, {"sub": 0, "exp": 200}, {"sub": 7, "exp": "nan"}):
            with self.assertRaises(ValueError):
                verify_token(token(payload), "unit-test-key", now=100)

    def test_invalid_auth_never_accepted(self):
        for header in ("", "Bearer invalid", token({"sub": 7, "exp": 200}) + "changed"):
            with self.assertRaises(ValueError):
                verify_token(header, "unit-test-key", now=100)

    def test_metadata_contains_no_client_data(self):
        event = clean_event(json.dumps({"resource": "leads", "operation": "INSERT", "id": "9007199254740999", "lead_id": None, "telefono": "secret", "mensaje": "secret"}))
        self.assertEqual(event, {"resource": "leads", "operation": "INSERT", "id": "9007199254740999"})
        with self.assertRaises(ValueError):
            clean_event('{"resource":"arbitrary", "operation":"INSERT"}')

    def test_slow_client_gets_reset_not_silent_loss(self):
        hub = Hub()
        client = hub.subscribe()
        for i in range(257):
            hub.publish("change", {"id": str(i)})
        self.assertEqual(client.get_nowait(), ("reset", {}))
        with self.assertRaises(queue.Empty):
            client.get_nowait()
        hub.unsubscribe(client)
        self.assertEqual(len(hub.clients), 0)


unittest.main()
