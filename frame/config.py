"""Persistent configuration store.

All state lives in one data directory (a Docker volume). Files that may
contain credentials (session ids, password hash, server secret) are
written with 0600 permissions. Writes are atomic (tmp file + rename).
"""
import json
import os
import secrets
import threading
import time
from pathlib import Path

DEFAULT_DEVICE = {
    "people": [],          # ["account|Person Name", ...]
    "albums": [],          # ["account|album_id|Album Name", ...]
    "interval": 30,        # seconds per photo
    "shuffle": True,
    "fit": "contain",      # "contain" (blurred fill) or "fill" (crop)
    "width": 1024,         # max photo width requested (512..2048)
    "night_start": 23,     # hour 0..23, == night_end disables night mode
    "night_end": 7,
    "show_clock": True,
    "show_weather": True,
    "lat": 25.033,
    "lon": 121.565,
    "place": "台北",
}


def _clamp_int(value, lo, hi, default):
    try:
        return max(lo, min(hi, int(value)))
    except (TypeError, ValueError):
        return default


def _clamp_float(value, lo, hi, default):
    try:
        return max(lo, min(hi, float(value)))
    except (TypeError, ValueError):
        return default


def validate_device(raw):
    """Return a clean device-settings dict; unknown keys are dropped."""
    raw = raw if isinstance(raw, dict) else {}
    out = dict(DEFAULT_DEVICE)
    for key in ("people", "albums"):
        val = raw.get(key)
        if isinstance(val, list):
            out[key] = [str(v)[:200] for v in val if isinstance(v, str)][:200]
    out["interval"] = _clamp_int(raw.get("interval"), 5, 3600, DEFAULT_DEVICE["interval"])
    out["width"] = _clamp_int(raw.get("width"), 512, 2048, DEFAULT_DEVICE["width"])
    out["night_start"] = _clamp_int(raw.get("night_start"), 0, 23, DEFAULT_DEVICE["night_start"])
    out["night_end"] = _clamp_int(raw.get("night_end"), 0, 23, DEFAULT_DEVICE["night_end"])
    out["lat"] = _clamp_float(raw.get("lat"), -90, 90, DEFAULT_DEVICE["lat"])
    out["lon"] = _clamp_float(raw.get("lon"), -180, 180, DEFAULT_DEVICE["lon"])
    out["shuffle"] = bool(raw.get("shuffle", DEFAULT_DEVICE["shuffle"]))
    out["show_clock"] = bool(raw.get("show_clock", DEFAULT_DEVICE["show_clock"]))
    out["show_weather"] = bool(raw.get("show_weather", DEFAULT_DEVICE["show_weather"]))
    out["fit"] = raw.get("fit") if raw.get("fit") in ("contain", "fill") else "contain"
    place = raw.get("place")
    out["place"] = str(place)[:40] if isinstance(place, str) and place.strip() else DEFAULT_DEVICE["place"]
    return out


class Store:
    def __init__(self, data_dir):
        self.dir = Path(data_dir)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.cache_dir = self.dir / "cache"
        self.cache_dir.mkdir(exist_ok=True)
        self._lock = threading.Lock()
        self._config_path = self.dir / "config.json"
        self._config = self._load()

    def _load(self):
        try:
            data = json.loads(self._config_path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception:
            pass
        return {}

    def _save_locked(self):
        tmp = self._config_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._config, ensure_ascii=False, indent=1), encoding="utf-8")
        os.chmod(tmp, 0o600)
        os.replace(tmp, self._config_path)

    def get(self, key, default=None):
        with self._lock:
            return self._config.get(key, default)

    def set(self, key, value):
        with self._lock:
            self._config[key] = value
            self._save_locked()

    # -- admin password / server secret -----------------------------------
    def admin_hash(self):
        return self.get("admin_password_hash")

    def set_admin_hash(self, value):
        self.set("admin_password_hash", value)

    def secret(self):
        value = self.get("server_secret")
        if not value:
            value = secrets.token_hex(32)
            self.set("server_secret", value)
        return value

    # -- DSM accounts ------------------------------------------------------
    def accounts(self):
        return list(self.get("accounts", []))

    def dsm_url(self):
        return self.get("dsm_url", "")

    def save_account(self, dsm_url, user, sid):
        with self._lock:
            self._config["dsm_url"] = dsm_url
            accounts = [a for a in self._config.get("accounts", []) if a.get("user") != user]
            accounts.append({"user": user})
            self._config["accounts"] = accounts
            self._save_locked()
        self._write_private(self._sid_path(user), sid)

    def remove_account(self, user):
        with self._lock:
            self._config["accounts"] = [a for a in self._config.get("accounts", []) if a.get("user") != user]
            self._save_locked()
        try:
            self._sid_path(user).unlink()
        except FileNotFoundError:
            pass

    def _sid_path(self, user):
        safe = "".join(c if c.isalnum() or c in "-_." else "_" for c in user)
        return self.dir / ("sid-" + safe + ".txt")

    def sid(self, user):
        try:
            return self._sid_path(user).read_text(encoding="utf-8").strip() or None
        except Exception:
            return None

    @staticmethod
    def _write_private(path, text):
        tmp = path.with_suffix(".tmp")
        tmp.write_text(text, encoding="utf-8")
        os.chmod(tmp, 0o600)
        os.replace(tmp, path)

    # -- per-device settings ----------------------------------------------
    def device_settings(self, device_id):
        """Settings for a device. A brand-new device (e.g. the same iPad
        reopened from the home screen, where iOS isolates storage) inherits
        the most-recently-updated existing device's settings, so playback
        and choices carry over with zero work on the iPad. Inheritance is
        computed on read and only persisted when that device first saves,
        so unauthenticated requests cannot grow the config."""
        devices = self.get("devices", {})
        if device_id in devices:
            return validate_device(devices[device_id])
        if devices:
            updated = self.get("device_updated", {})
            # max by (timestamp, insertion order); legacy devices have no
            # timestamp and fall back to last-inserted.
            best = max(enumerate(devices),
                       key=lambda pair: (updated.get(pair[1], 0), pair[0]))[1]
            return validate_device(devices[best])
        return validate_device({})

    def save_device_settings(self, device_id, settings):
        clean = validate_device(settings)
        with self._lock:
            devices = dict(self._config.get("devices", {}))
            devices[device_id] = clean
            self._config["devices"] = devices
            updated = dict(self._config.get("device_updated", {}))
            updated[device_id] = time.time()
            self._config["device_updated"] = updated
            self._save_locked()
        return clean
