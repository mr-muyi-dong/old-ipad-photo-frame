"""End-to-end smoke test with a fake DSM (entry.cgi/auth.cgi)."""
import io
import json
import sys
import tempfile
import threading
import unittest
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).parent.parent))

from PIL import Image

from frame.server import App, make_handler


def jpeg_bytes():
    buf = io.BytesIO()
    Image.new("RGB", (1600, 900), (30, 120, 200)).save(buf, "JPEG")
    return buf.getvalue()


class FakeDsm(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def _json(self, obj):
        body = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(parsed.query).items()}
        if parsed.path == "/webapi/auth.cgi":
            assert q["account"] == "alice"
            return self._json({"success": True, "data": {"sid": "fake-sid"}})
        api = q.get("api")
        assert q.get("_sid") == "fake-sid"
        if api == "SYNO.Foto.Browse.Person":
            return self._json({"success": True, "data": {"list": [
                {"id": 7, "name": "Mom", "item_count": 1}]}})
        if api == "SYNO.Foto.Browse.Album":
            return self._json({"success": True, "data": {"list": []}})
        if api == "SYNO.Foto.Browse.Item":
            assert q.get("person_id") == "7"
            return self._json({"success": True, "data": {"list": [
                {"id": 101, "filename": "a.jpg"}]}})
        if api == "SYNO.Foto.Download":
            body = jpeg_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "image/jpeg")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return self._json({"success": False, "error": {"code": 404}})


class EndToEndTest(unittest.TestCase):
    def setUp(self):
        self.dsm = ThreadingHTTPServer(("127.0.0.1", 0), FakeDsm)
        threading.Thread(target=self.dsm.serve_forever, daemon=True).start()
        self.dsm_url = "http://127.0.0.1:%d" % self.dsm.server_address[1]
        self.tmp = tempfile.TemporaryDirectory()
        app = App(self.tmp.name)
        self.app = app
        self.app_server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(app))
        threading.Thread(target=self.app_server.serve_forever, daemon=True).start()
        self.base = "http://127.0.0.1:%d" % self.app_server.server_address[1]
        self.cookie = ""

    def tearDown(self):
        self.dsm.shutdown()
        self.app_server.shutdown()
        self.tmp.cleanup()

    def call(self, method, path, body=None):
        req = urllib.request.Request(self.base + path, method=method)
        req.add_header("X-Frame-Request", "1")
        if self.cookie:
            req.add_header("Cookie", self.cookie)
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            req.add_header("Content-Type", "application/json")
        try:
            with urllib.request.urlopen(req, data=data, timeout=10) as resp:
                set_cookie = resp.headers.get("Set-Cookie", "")
                if set_cookie:
                    self.cookie = set_cookie.split(";")[0]
                return resp.status, resp.read()
        except urllib.error.HTTPError as exc:
            return exc.code, exc.read()

    def test_full_flow(self):
        status, body = self.call("GET", "/api/state?device=dev-1")
        self.assertTrue(json.loads(body)["setup_needed"])

        status, _ = self.call("POST", "/api/accounts",
                              {"dsm_url": self.dsm_url, "user": "alice", "password": "x"})
        self.assertEqual(status, 401)  # not authed yet

        status, _ = self.call("GET", "/api/thumb?account=alice&person=Mom")
        self.assertEqual(status, 401)  # thumbnails need admin session

        status, _ = self.call("POST", "/api/setup", {"password": "admin-pass-123"})
        self.assertEqual(status, 200)

        status, _ = self.call("POST", "/api/accounts",
                              {"dsm_url": self.dsm_url, "user": "alice", "password": "nas-pass"})
        self.assertEqual(status, 200)

        status, body = self.call("GET", "/api/people")
        people = json.loads(body)["accounts"][0]["items"]
        self.assertEqual(people[0]["name"], "Mom")

        status, _ = self.call("POST", "/api/settings", {
            "device": "dev-1",
            "settings": {"people": ["alice|Mom"], "width": 1024, "shuffle": False}})
        self.assertEqual(status, 200)

        status, body = self.call("GET", "/api/playlist?device=dev-1")
        photos = json.loads(body)["photos"]
        self.assertEqual(len(photos), 1)

        status, body = self.call("GET", "/api/photo/%s?w=1024" % photos[0])
        self.assertEqual(status, 200)
        img = Image.open(io.BytesIO(body))
        self.assertEqual(img.width, 1024)

        status, body = self.call("GET", "/api/thumb?account=alice&person=Mom")
        self.assertEqual(status, 200)
        thumb = Image.open(io.BytesIO(body))
        self.assertLessEqual(thumb.width, 320)

        status, _ = self.call("GET", "/api/thumb?account=nobody&person=Mom")
        self.assertEqual(status, 404)  # unknown account
        status, _ = self.call("GET", "/api/thumb?account=alice&person=..%2F..%2Fetc")
        self.assertEqual(status, 404)  # unknown person / traversal attempt
        status, _ = self.call("GET", "/api/thumb?account=alice&album=abc")
        self.assertEqual(status, 404)  # album id must be numeric
        status, _ = self.call("GET", "/api/thumb?account=alice")
        self.assertEqual(status, 404)  # need exactly one of person/album

        # Played-photo cache deletion: bad token rejected, good token works.
        status, _ = self.call("POST", "/api/photo-played", {"token": photos[0] + "x"})
        self.assertEqual(status, 404)
        status, body = self.call("POST", "/api/photo-played", {"token": photos[0]})
        self.assertEqual(status, 200)
        self.assertGreaterEqual(json.loads(body)["removed"], 1)
        # Photo still serves afterwards (re-fetched and re-cached).
        status, _ = self.call("GET", "/api/photo/%s?w=1024" % photos[0])
        self.assertEqual(status, 200)

        status, body = self.call("GET", "/api/health")
        self.assertTrue(json.loads(body)["ok"])

    def test_version_endpoint_requires_auth_and_uses_mock(self):
        from frame.version import APP_VERSION, VersionChecker
        status, _ = self.call("GET", "/api/version")
        self.assertEqual(status, 401)  # admin only

        class Resp:
            def read(self):
                return b'{"tag_name": "v9.9.9"}'
            def __enter__(self):
                return self
            def __exit__(self, *a):
                return False

        self.app.version_checker = VersionChecker(opener=lambda req: Resp())
        status, _ = self.call("POST", "/api/setup", {"password": "admin-pass-123"})
        self.assertEqual(status, 200)
        status, body = self.call("GET", "/api/version")
        self.assertEqual(status, 200)
        data = json.loads(body)
        self.assertEqual(data["current"], APP_VERSION)
        self.assertEqual(data["latest"], "9.9.9")
        self.assertTrue(data["update_available"])
        self.assertFalse(data["error"])
        self.assertIn("checked_at", data)


if __name__ == "__main__":
    unittest.main()
