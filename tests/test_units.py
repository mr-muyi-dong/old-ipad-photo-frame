import io
import os
import stat
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from PIL import Image

from frame.config import Store, validate_device
from frame.images import ImageCache, cache_key, resize_bytes
from frame.playlist import build_playlist
from frame.version import APP_VERSION, VersionChecker, is_newer, parse_version
from frame.security import (RateLimiter, Sessions, hash_password,
                            make_photo_token, parse_photo_token, verify_password)


def jpeg_bytes(w=2000, h=1000, color=(200, 30, 30)):
    buf = io.BytesIO()
    Image.new("RGB", (w, h), color).save(buf, "JPEG")
    return buf.getvalue()


class ConfigTest(unittest.TestCase):
    def test_validate_clamps_and_drops_unknown(self):
        out = validate_device({"interval": 1, "width": 99999, "fit": "evil",
                               "people": ["a|Mom", 3], "hack": True, "lat": 999})
        self.assertEqual(out["interval"], 5)
        self.assertEqual(out["width"], 2048)
        self.assertEqual(out["fit"], "contain")
        self.assertEqual(out["people"], ["a|Mom"])
        self.assertNotIn("hack", out)
        self.assertEqual(out["lat"], 90)

    def test_store_roundtrip_and_perms(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(tmp)
            store.save_account("http://nas:5000", "alice", "sid-123")
            store.save_device_settings("dev-1", {"people": ["alice|Mom"], "interval": 60})
            again = Store(tmp)
            self.assertEqual(again.sid("alice"), "sid-123")
            self.assertEqual(again.device_settings("dev-1")["interval"], 60)
            mode = stat.S_IMODE(os.stat(Path(tmp) / "sid-alice.txt").st_mode)
            self.assertEqual(mode, 0o600)


    def test_new_device_inherits_most_recent_settings(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(tmp)
            # No devices yet: defaults, no sources.
            self.assertEqual(store.device_settings("dev-new")["people"], [])
            store.save_device_settings("dev-old", {"people": ["alice|Mom"], "interval": 60})
            store.save_device_settings("dev-home", {"people": ["alice|Dad"],
                                                    "interval": 10, "place": "桃園"})
            # Same iPad reopened from home screen = new device id: inherits
            # the most-recently-updated device's settings.
            inherited = store.device_settings("dev-standalone")
            self.assertEqual(inherited["people"], ["alice|Dad"])
            self.assertEqual(inherited["interval"], 10)
            self.assertEqual(inherited["place"], "桃園")
            # Inheritance is read-only: not persisted until that device saves,
            # so unauthenticated requests cannot grow the config.
            self.assertNotIn("dev-standalone", Store(tmp).get("devices", {}))
            # Existing devices keep their own settings.
            self.assertEqual(store.device_settings("dev-old")["interval"], 60)
            # After the new device saves, it becomes the inheritance source.
            store.save_device_settings("dev-standalone", {"people": ["alice|Kid"]})
            self.assertEqual(store.device_settings("dev-next")["people"], ["alice|Kid"])


class SecurityTest(unittest.TestCase):
    def test_sessions_persist_hashed_across_restart(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(tmp)
            token = Sessions(store=store).create()
            # Raw token never stored; a fresh Sessions (server restart)
            # with the same store still accepts it.
            self.assertNotIn(token, str(store.get("sessions", {})))
            restarted = Sessions(store=Store(tmp))
            self.assertTrue(restarted.valid(token))
            restarted.destroy(token)
            self.assertFalse(Sessions(store=Store(tmp)).valid(token))
            self.assertFalse(restarted.valid("bogus"))

    def test_password_hash(self):
        stored = hash_password("correct horse")
        self.assertTrue(verify_password("correct horse", stored))
        self.assertFalse(verify_password("wrong", stored))
        self.assertNotIn("correct", stored)

    def test_photo_token(self):
        token = make_photo_token("secret", "alice", 42)
        self.assertEqual(parse_photo_token("secret", token), ("alice", 42))
        self.assertIsNone(parse_photo_token("other", token))
        self.assertIsNone(parse_photo_token("secret", token + "x"))
        self.assertIsNone(parse_photo_token("secret", "../../etc/passwd"))

    def test_rate_limiter(self):
        limiter = RateLimiter(max_failures=3, window=60, lockout=60)
        for _ in range(3):
            limiter.record_failure("1.2.3.4")
        self.assertFalse(limiter.allowed("1.2.3.4"))
        self.assertTrue(limiter.allowed("5.6.7.8"))


class ImageTest(unittest.TestCase):
    def test_resize(self):
        out = resize_bytes(jpeg_bytes(), 1024)
        img = Image.open(io.BytesIO(out))
        self.assertEqual(img.width, 1024)
        self.assertEqual(img.height, 512)

    def test_cache_key_and_eviction(self):
        self.assertNotEqual(cache_key("a", 1, 1024), cache_key("a", 1, 800))
        with tempfile.TemporaryDirectory() as tmp:
            cache = ImageCache(tmp, max_bytes=3000)
            for i in range(5):
                cache.put("a", i, 1024, b"x" * 2000)
            total = sum(p.stat().st_size for p in Path(tmp).glob("*.jpg"))
            self.assertLessEqual(total, 3000)

    def test_cache_delete_variants(self):
        with tempfile.TemporaryDirectory() as tmp:
            cache = ImageCache(tmp)
            cache.put("a", 1, 1024, b"x" * 100)
            cache.put("a", 1, 1536, b"y" * 100)
            cache.put("a", 2, 1024, b"z" * 100)
            self.assertEqual(cache.delete("a", 1), 2)
            self.assertIsNone(cache.get("a", 1, 1024))
            self.assertIsNone(cache.get("a", 1, 1536))
            self.assertIsNotNone(cache.get("a", 2, 1024))  # other photo kept
            self.assertEqual(cache.delete("a", 999), 0)


class FakeClient:
    def people(self, sid):
        return [{"id": 7, "name": "Mom", "count": 2}]

    def person_items(self, sid, person_id):
        return [{"id": 1}, {"id": 2}]

    def album_items(self, sid, album_id):
        return [{"id": 2}, {"id": 3}]


class PlaylistTest(unittest.TestCase):
    def test_dedupe_people_and_albums(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(tmp)
            store.save_account("http://nas:5000", "alice", "sid")
            settings = validate_device({
                "people": ["alice|Mom"], "albums": ["alice|9|Trip"], "shuffle": False})
            items = build_playlist(store, lambda url: FakeClient(), settings)
            self.assertEqual([i["item_id"] for i in items], [1, 2, 3])


class VersionTest(unittest.TestCase):
    def test_parse_and_compare(self):
        self.assertEqual(parse_version("v1.2.3"), (1, 2, 3))
        self.assertEqual(parse_version("1.2"), (1, 2))
        self.assertIsNone(parse_version("latest"))
        self.assertIsNone(parse_version(None))
        self.assertTrue(is_newer("v1.2.0", "1.1.0"))
        self.assertTrue(is_newer("1.2.1", "1.2"))
        self.assertFalse(is_newer("1.2", "1.2.0"))
        self.assertFalse(is_newer("1.0.9", "1.1.0"))
        self.assertFalse(is_newer("garbage", "1.1.0"))

    def test_checker_mocked_fetch_and_cache(self):
        calls = []

        class Resp:
            def read(self):
                return b'{"tag_name": "v9.9.9"}'
            def __enter__(self):
                return self
            def __exit__(self, *a):
                return False

        def opener(req):
            calls.append(req.full_url)
            assert "old-ipad-photo-frame" in req.headers.get("User-agent", "")
            return Resp()

        checker = VersionChecker(opener=opener)
        out = checker.check()
        self.assertEqual(out["current"], APP_VERSION)
        self.assertEqual(out["latest"], "9.9.9")
        self.assertTrue(out["update_available"])
        self.assertFalse(out["error"])
        self.assertIn("T", out["checked_at"])
        checker.check()
        self.assertEqual(len(calls), 1)  # 6h cache: one fetch only

    def test_checker_failure_never_raises(self):
        def opener(req):
            raise OSError("no network")
        out = VersionChecker(opener=opener).check()
        self.assertEqual(out["current"], APP_VERSION)
        self.assertIsNone(out["latest"])
        self.assertFalse(out["update_available"])
        self.assertTrue(out["error"])


if __name__ == "__main__":
    unittest.main()
