"""HTTP server: static frame UI + JSON API. LAN-only by design.

Auth model:
  - Viewing photos / playlist / weather: no login (home LAN appliance).
  - Changing anything (accounts, settings, password): admin session.
    First run sets the admin password; cookie is HttpOnly + SameSite=Lax,
    and state-changing requests must send the X-Frame-Request header
    (CSRF defence for old browsers without SameSite support).
"""
import json
import logging
import os
import re
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from . import __version__
from .config import Store, validate_device
from .dsm import DsmClient, DsmError, validate_dsm_url
from .images import HEIC_SUPPORTED, ImageCache, ImageError, placeholder_bytes, resize_bytes
from .playlist import build_playlist
from .security import RateLimiter, Sessions, hash_password, make_photo_token, parse_photo_token, verify_password
from .version import VersionChecker
from .weather import fetch_weather, geocode_place

log = logging.getLogger("frame.server")
STATIC = Path(__file__).parent / "static"
DEVICE_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
MAX_BODY = 64 * 1024


class App:
    def __init__(self, data_dir, cache_max_bytes=500 * 1024 * 1024):
        self.store = Store(data_dir)
        self.sessions = Sessions(store=self.store)
        self.limiter = RateLimiter()
        self.cache = ImageCache(self.store.cache_dir, cache_max_bytes)
        self.client_factory = lambda url: DsmClient(url)
        self.version_checker = VersionChecker()

    def client(self):
        return self.client_factory(self.store.dsm_url())


def make_handler(app):
    class Handler(BaseHTTPRequestHandler):
        server_version = "OldIpadFrame/" + __version__

        # -- helpers ------------------------------------------------------
        def log_message(self, fmt, *args):
            log.info("%s %s", self.client_address[0], fmt % args)

        def _send(self, code, body, content_type="application/json; charset=utf-8", extra=None):
            if isinstance(body, (dict, list)):
                body = json.dumps(body, ensure_ascii=False).encode("utf-8")
            elif isinstance(body, str):
                body = body.encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Content-Security-Policy",
                             "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'")
            for key, value in (extra or {}).items():
                self.send_header(key, value)
            self.end_headers()
            self.wfile.write(body)

        def _error(self, code, message):
            self._send(code, {"error": message})

        def _body_json(self):
            length = int(self.headers.get("Content-Length") or 0)
            if length <= 0 or length > MAX_BODY:
                raise ValueError("請求內容大小不正確")
            return json.loads(self.rfile.read(length).decode("utf-8"))

        def _session_token(self):
            jar = cookies.SimpleCookie(self.headers.get("Cookie", ""))
            morsel = jar.get("frame_session")
            return morsel.value if morsel else None

        def _authed(self):
            return app.sessions.valid(self._session_token())

        def _require_auth(self):
            if self.headers.get("X-Frame-Request") != "1":
                self._error(403, "缺少必要標頭")
                return False
            if not self._authed():
                self._error(401, "請先登入管理密碼")
                return False
            return True

        def _device_id(self, query):
            device = (query.get("device") or ["default"])[0]
            return device if DEVICE_RE.match(device) else "default"

        def _set_session_cookie(self, token):
            return {"Set-Cookie": "frame_session=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=%d"
                    % (token, app.sessions.ttl)}

        # -- GET ----------------------------------------------------------
        def do_GET(self):
            parsed = urlparse(self.path)
            path, query = parsed.path, parse_qs(parsed.query)
            try:
                if path in ("/", "/index.html"):
                    return self._static("index.html", "text/html; charset=utf-8")
                if path == "/app.js":
                    return self._static("app.js", "application/javascript; charset=utf-8")
                if path == "/style.css":
                    return self._static("style.css", "text/css; charset=utf-8")
                if path in ("/apple-touch-icon.png", "/favicon.png", "/icon-512.png"):
                    from . import icons
                    data = {"/apple-touch-icon.png": icons.APPLE_TOUCH_ICON,
                            "/favicon.png": icons.FAVICON,
                            "/icon-512.png": icons.ICON_512}[path]
                    return self._send(200, data, "image/png",
                                      {"Cache-Control": "public, max-age=86400"})
                if path == "/manifest.json":
                    return self._static("manifest.json", "application/manifest+json")
                if path == "/api/health":
                    return self._send(200, {"ok": True, "version": __version__, "heic": HEIC_SUPPORTED})
                if path == "/api/state":
                    device = self._device_id(query)
                    return self._send(200, {
                        "setup_needed": not app.store.admin_hash(),
                        "authed": self._authed(),
                        "dsm_url": app.store.dsm_url(),
                        "accounts": [a["user"] for a in app.store.accounts()],
                        "settings": app.store.device_settings(device),
                    })
                if path == "/api/people":
                    return self._people_albums("people")
                if path == "/api/albums":
                    return self._people_albums("albums")
                if path == "/api/playlist":
                    device = self._device_id(query)
                    settings = app.store.device_settings(device)
                    items = build_playlist(app.store, app.client_factory, settings)
                    secret = app.store.secret()
                    return self._send(200, {"photos": [
                        make_photo_token(secret, i["account"], i["item_id"]) for i in items]})
                if path == "/api/thumb":
                    return self._thumb(query)
                if path.startswith("/api/photo/"):
                    return self._photo(path.rsplit("/", 1)[1], query)
                if path == "/api/geocode":
                    if not self._authed():
                        return self._error(401, "請先登入管理密碼")
                    q = (query.get("q") or [""])[0].strip()[:60]
                    if not q:
                        return self._send(200, {"results": []})
                    try:
                        return self._send(200, {"results": geocode_place(q)})
                    except Exception:
                        return self._error(502, "地名搜尋暫時無法使用")
                if path == "/api/version":
                    if not self._authed():
                        return self._error(401, "請先登入管理密碼")
                    return self._send(200, app.version_checker.check())
                if path == "/api/weather":
                    device = self._device_id(query)
                    settings = app.store.device_settings(device)
                    try:
                        result = fetch_weather(settings["lat"], settings["lon"])
                        result = dict(result, place=settings["place"])
                    except Exception:
                        result = {"temp": None, "text": "", "place": settings["place"]}
                    return self._send(200, result)
                return self._error(404, "找不到頁面")
            except Exception as exc:
                log.exception("GET %s failed", path)
                return self._error(500, "伺服器錯誤：%s" % exc)

        def _static(self, name, content_type):
            data = (STATIC / name).read_bytes()
            self._send(200, data, content_type, {"Cache-Control": "no-cache"})

        def _people_albums(self, kind):
            if not self._authed():
                return self._error(401, "請先登入管理密碼")
            out = []
            if app.store.dsm_url():
                client = app.client()
                for account in app.store.accounts():
                    user = account["user"]
                    sid = app.store.sid(user)
                    if not sid:
                        out.append({"account": user, "error": "登入失效，請重新新增此帳號", "items": []})
                        continue
                    try:
                        items = client.people(sid) if kind == "people" else client.albums(sid)
                        out.append({"account": user, "items": items})
                    except DsmError as exc:
                        out.append({"account": user, "error": str(exc), "items": []})
            return self._send(200, {"accounts": out})

        def _thumb(self, query):
            """Cover thumbnail for a person/album card. Admin session only."""
            if not self._authed():
                return self._error(401, "請先登入管理密碼")
            account = (query.get("account") or [""])[0]
            person = (query.get("person") or [""])[0]
            album = (query.get("album") or [""])[0]
            accounts = [a["user"] for a in app.store.accounts()]
            if account not in accounts or bool(person) == bool(album):
                return self._error(404, "找不到這個來源")
            if person and (len(person) > 100 or any(ord(c) < 32 for c in person)):
                return self._error(404, "找不到這個人物")
            if album and not re.match(r"^\d{1,12}$", album):
                return self._error(404, "找不到這個相簿")
            cache_id = "thumb-person-" + person if person else "thumb-album-" + album
            cached = app.cache.get(account, cache_id, 320)
            if cached is None:
                sid = app.store.sid(account)
                if not sid or not app.store.dsm_url():
                    return self._error(404, "帳號登入失效")
                client = app.client()
                try:
                    if person:
                        match = [p for p in client.people(sid) if p["name"] == person]
                        if not match:
                            return self._error(404, "找不到這個人物")
                        item_id = client.first_item_id(sid, person_id=match[0]["id"])
                    else:
                        item_id = client.first_item_id(sid, album_id=int(album))
                    if item_id is None:
                        cached = placeholder_bytes()
                    else:
                        raw = client.download(sid, item_id)
                        cached = resize_bytes(raw, 320)
                except (DsmError, ImageError) as exc:
                    log.warning("thumb %s skipped: %s", cache_id, exc)
                    cached = placeholder_bytes()
                cached = app.cache.put(account, cache_id, 320, cached)
            return self._send(200, cached, "image/jpeg",
                              {"Cache-Control": "private, max-age=3600"})

        def _photo(self, token, query):
            parsed_token = parse_photo_token(app.store.secret(), token)
            if not parsed_token:
                return self._error(404, "照片不存在")
            account, item_id = parsed_token
            try:
                width = max(512, min(2048, int((query.get("w") or ["1024"])[0])))
            except ValueError:
                width = 1024
            cached = app.cache.get(account, item_id, width)
            if cached is None:
                sid = app.store.sid(account)
                if not sid or not app.store.dsm_url():
                    return self._error(404, "帳號登入失效")
                try:
                    raw = app.client().download(sid, item_id)
                    cached = app.cache.put(account, item_id, width, resize_bytes(raw, width))
                except (DsmError, ImageError) as exc:
                    log.warning("photo %s/%s skipped: %s", account, item_id, exc)
                    return self._error(422, "這張照片無法顯示，已跳過")
            return self._send(200, cached, "image/jpeg",
                              {"Cache-Control": "private, max-age=86400"})

        # -- POST ---------------------------------------------------------
        def do_POST(self):
            path = urlparse(self.path).path
            try:
                if path == "/api/setup":
                    return self._setup()
                if path == "/api/login":
                    return self._login()
                if path == "/api/logout":
                    if not self._require_auth():
                        return
                    app.sessions.destroy(self._session_token())
                    return self._send(200, {"ok": True})
                if path == "/api/accounts":
                    return self._add_account()
                if path == "/api/accounts/remove":
                    if not self._require_auth():
                        return
                    body = self._body_json()
                    app.store.remove_account(str(body.get("user", ""))[:100])
                    return self._send(200, {"ok": True})
                if path == "/api/photo-played":
                    return self._photo_played()
                if path == "/api/settings":
                    if not self._require_auth():
                        return
                    body = self._body_json()
                    device = body.get("device", "default")
                    if not isinstance(device, str) or not DEVICE_RE.match(device):
                        device = "default"
                    saved = app.store.save_device_settings(device, body.get("settings", {}))
                    return self._send(200, {"ok": True, "settings": saved})
                return self._error(404, "找不到頁面")
            except (ValueError, json.JSONDecodeError) as exc:
                return self._error(400, "請求格式錯誤：%s" % exc)
            except Exception as exc:
                log.exception("POST %s failed", path)
                return self._error(500, "伺服器錯誤：%s" % exc)

        def _photo_played(self):
            # Playback has no login; the HMAC photo token is the credential.
            # Deleting only ever removes a re-creatable cache file.
            if self.headers.get("X-Frame-Request") != "1":
                return self._error(403, "缺少必要標頭")
            body = self._body_json()
            parsed = parse_photo_token(app.store.secret(), str(body.get("token", "")))
            if not parsed:
                return self._error(404, "照片不存在")
            removed = app.cache.delete(parsed[0], parsed[1])
            return self._send(200, {"ok": True, "removed": removed})

        def _setup(self):
            if self.headers.get("X-Frame-Request") != "1":
                return self._error(403, "缺少必要標頭")
            if app.store.admin_hash():
                return self._error(409, "已經設定過管理密碼")
            body = self._body_json()
            password = str(body.get("password", ""))
            if len(password) < 8:
                return self._error(400, "管理密碼至少 8 個字")
            app.store.set_admin_hash(hash_password(password))
            token = app.sessions.create()
            log.info("admin password set from %s", self.client_address[0])
            return self._send(200, {"ok": True}, extra=self._set_session_cookie(token))

        def _login(self):
            if self.headers.get("X-Frame-Request") != "1":
                return self._error(403, "缺少必要標頭")
            ip = self.client_address[0]
            if not app.limiter.allowed(ip):
                return self._error(429, "登入失敗太多次，請稍後再試")
            body = self._body_json()
            stored = app.store.admin_hash()
            if not stored or not verify_password(str(body.get("password", "")), stored):
                app.limiter.record_failure(ip)
                return self._error(401, "密碼錯誤")
            app.limiter.record_success(ip)
            token = app.sessions.create()
            return self._send(200, {"ok": True}, extra=self._set_session_cookie(token))

        def _add_account(self):
            if not self._require_auth():
                return
            body = self._body_json()
            user = str(body.get("user", "")).strip()[:100]
            password = str(body.get("password", ""))
            if not user or not password:
                return self._error(400, "請輸入 NAS 帳號和密碼")
            try:
                dsm_url = validate_dsm_url(str(body.get("dsm_url", "")))
                sid = app.client_factory(dsm_url).login(user, password)
            except DsmError as exc:
                return self._error(400, str(exc))
            app.store.save_account(dsm_url, user, sid)
            log.info("DSM account added: %s", user)
            return self._send(200, {"ok": True})

    return Handler


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    data_dir = os.environ.get("DATA_DIR", "/data")
    port = int(os.environ.get("PORT", "8080"))
    cache_mb = int(os.environ.get("CACHE_MAX_MB", "500"))
    app = App(data_dir, cache_mb * 1024 * 1024)
    app.store.secret()
    server = ThreadingHTTPServer(("0.0.0.0", port), make_handler(app))
    log.info("old-ipad-photo-frame %s listening on :%d (data=%s, heic=%s)",
             __version__, port, data_dir, HEIC_SUPPORTED)
    server.serve_forever()


if __name__ == "__main__":
    main()
