"""Synology DSM / Synology Photos API client.

Patterns proven in production use (2026-12):
  - login:  GET /webapi/auth.cgi  SYNO.API.Auth v3, session=SynologyPhotos,
            format=sid. The password is used once; only the sid is kept.
  - people: SYNO.Foto.Browse.Person list (personal space)
  - items:  SYNO.Foto.Browse.Item list with person_id, type=photo
  - file:   SYNO.Foto.Download download, unit_id=[id]

Album listing (SYNO.Foto.Browse.Album list, items via album_id) follows
the same documented-by-community shape but is NOT yet verified on a real
NAS; failures degrade to an empty album list and never break people mode.
"""
import json
import urllib.parse
import urllib.request


class DsmError(Exception):
    pass


def validate_dsm_url(url):
    url = (url or "").strip().rstrip("/")
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise DsmError("DSM 位址格式錯誤，請輸入例如 http://192.168.1.10:5000")
    if parsed.username or parsed.password:
        raise DsmError("DSM 位址不要包含帳號密碼")
    return url


class DsmClient:
    def __init__(self, base_url, timeout=30):
        self.base = validate_dsm_url(base_url)
        self.timeout = timeout

    def _get_json(self, path, params):
        url = self.base + path + "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(url, headers={"User-Agent": "old-ipad-photo-frame/0.1"})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as exc:
            raise DsmError("連不上 NAS，請確認位址和網路：%s" % exc)

    def login(self, user, password):
        data = self._get_json("/webapi/auth.cgi", {
            "api": "SYNO.API.Auth", "version": "3", "method": "login",
            "account": user, "passwd": password,
            "session": "SynologyPhotos", "format": "sid",
        })
        if not data.get("success"):
            raise DsmError("DSM 登入失敗：帳密錯誤，或帳號開了兩步驟驗證（請改用沒有兩步驟的專用帳號）")
        return data["data"]["sid"]

    def call(self, sid, api, method, **params):
        query = {"api": api, "version": "1", "method": method, "_sid": sid}
        query.update(params)
        data = self._get_json("/webapi/entry.cgi", query)
        if not data.get("success"):
            raise DsmError("%s.%s 失敗（登入可能已失效，請重新新增帳號）" % (api, method))
        return data.get("data") or {}

    def people(self, sid):
        items = self.call(sid, "SYNO.Foto.Browse.Person", "list", offset=0, limit=1000).get("list", [])
        return [{"id": p["id"], "name": p["name"], "count": p.get("item_count", 0)}
                for p in items if p.get("name")]

    def albums(self, sid):
        # Untested on real hardware; see module docstring.
        try:
            items = self.call(sid, "SYNO.Foto.Browse.Album", "list", offset=0, limit=1000).get("list", [])
        except DsmError:
            return []
        return [{"id": a["id"], "name": a.get("name", ""), "count": a.get("item_count", 0)}
                for a in items if a.get("name")]

    def _items(self, sid, **filters):
        out, offset = [], 0
        while True:
            data = self.call(sid, "SYNO.Foto.Browse.Item", "list",
                             offset=offset, limit=500, type="photo", **filters)
            batch = data.get("list", [])
            out.extend(batch)
            if len(batch) < 500:
                return out
            offset += 500

    def person_items(self, sid, person_id):
        return self._items(sid, person_id=person_id)

    def album_items(self, sid, album_id):
        return self._items(sid, album_id=album_id)

    def first_item_id(self, sid, person_id=None, album_id=None):
        """First photo id of a person/album (for cover thumbnails), or None."""
        filters = {}
        if person_id is not None:
            filters["person_id"] = int(person_id)
        if album_id is not None:
            filters["album_id"] = int(album_id)
        data = self.call(sid, "SYNO.Foto.Browse.Item", "list",
                         offset=0, limit=1, type="photo", **filters)
        items = data.get("list", [])
        return items[0]["id"] if items else None

    def download(self, sid, item_id):
        query = urllib.parse.urlencode({
            "api": "SYNO.Foto.Download", "version": "1", "method": "download",
            "unit_id": json.dumps([int(item_id)]), "_sid": sid,
        })
        req = urllib.request.Request(self.base + "/webapi/entry.cgi?" + query,
                                     headers={"User-Agent": "old-ipad-photo-frame/0.1"})
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                return resp.read()
        except Exception as exc:
            raise DsmError("下載照片失敗：%s" % exc)
