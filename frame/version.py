"""Update check: notify only, never self-update.

The settings page asks GitHub for the latest release tag (cached
server-side for 6 hours) and tells the user how to update manually in
Container Manager. No watchtower, no docker.sock, no privileged helper:
the frame container keeps its minimal permissions.
"""
import json
import re
import threading
import time
import urllib.request
from datetime import datetime, timezone

APP_VERSION = "1.1.0"
LATEST_URL = ("https://api.github.com/repos/mr-muyi-dong/"
              "old-ipad-photo-frame/releases/latest")
CACHE_TTL = 6 * 3600
TIMEOUT = 5

_VERSION_RE = re.compile(r"^v?(\d+(?:\.\d+)*)")


def parse_version(text):
    """'v1.2.3' -> (1, 2, 3); unparseable -> None."""
    if not isinstance(text, str):
        return None
    match = _VERSION_RE.match(text.strip())
    if not match:
        return None
    return tuple(int(part) for part in match.group(1).split("."))


def is_newer(latest, current):
    """True when latest > current, comparing numeric tuples.

    Shorter tuples are zero-padded: 1.2 == 1.2.0 < 1.2.1.
    """
    a, b = parse_version(latest), parse_version(current)
    if a is None or b is None:
        return False
    width = max(len(a), len(b))
    a += (0,) * (width - len(a))
    b += (0,) * (width - len(b))
    return a > b


def _fetch_latest_tag(opener=None):
    request = urllib.request.Request(LATEST_URL, headers={
        "User-Agent": "old-ipad-photo-frame/" + APP_VERSION,
        "Accept": "application/vnd.github+json",
    })
    open_fn = opener or (lambda req: urllib.request.urlopen(req, timeout=TIMEOUT))
    with open_fn(request) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    tag = data.get("tag_name", "")
    if parse_version(tag) is None:
        raise ValueError("unexpected tag_name: %r" % tag)
    return tag.lstrip("v")


class VersionChecker:
    """Caches the latest release tag; failures never raise to callers."""

    def __init__(self, opener=None, ttl=CACHE_TTL):
        self._opener = opener
        self._ttl = ttl
        self._lock = threading.Lock()
        self._cached = None  # (fetched_at_epoch, latest_version)

    def check(self):
        now = time.time()
        with self._lock:
            cached = self._cached
        if cached and now - cached[0] < self._ttl:
            latest, checked_at, error = cached[1], cached[0], False
        else:
            try:
                latest = _fetch_latest_tag(self._opener)
                checked_at, error = now, False
                with self._lock:
                    self._cached = (now, latest)
            except Exception:
                latest, checked_at, error = None, now, True
        return {
            "current": APP_VERSION,
            "latest": latest,
            "update_available": bool(latest) and is_newer(latest, APP_VERSION),
            "checked_at": datetime.fromtimestamp(
                checked_at, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "error": error,
        }
