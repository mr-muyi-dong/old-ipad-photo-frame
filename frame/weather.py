"""Weather via Open-Meteo (free, no API key), fetched and cached server-side."""
import json
import threading
import time
import urllib.parse
import urllib.request

CODES = {
    0: "晴", 1: "大致晴", 2: "多雲", 3: "陰",
    45: "霧", 48: "霧", 51: "毛毛雨", 53: "毛毛雨", 55: "毛毛雨",
    61: "小雨", 63: "雨", 65: "大雨", 66: "凍雨", 67: "凍雨",
    71: "小雪", 73: "雪", 75: "大雪", 77: "雪",
    80: "陣雨", 81: "陣雨", 82: "大陣雨", 85: "陣雪", 86: "陣雪",
    95: "雷雨", 96: "雷雨", 99: "雷雨",
}

_cache = {}
_lock = threading.Lock()
TTL = 1800


def fetch_weather(lat, lon, opener=None):
    key = (round(lat, 3), round(lon, 3))
    now = time.time()
    with _lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < TTL:
            return hit[1]
    query = urllib.parse.urlencode({
        "latitude": lat, "longitude": lon,
        "current": "temperature_2m,weather_code",
        "timezone": "auto",
    })
    url = "https://api.open-meteo.com/v1/forecast?" + query
    open_fn = opener or (lambda u: urllib.request.urlopen(u, timeout=10))
    with open_fn(url) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    current = data.get("current", {})
    result = {
        "temp": current.get("temperature_2m"),
        "text": CODES.get(current.get("weather_code"), ""),
    }
    with _lock:
        _cache[key] = (now, result)
    return result


def geocode_place(name, opener=None):
    """Search a place name via Open-Meteo geocoding (free, no key).

    Returns a list of {name, admin, country, lat, lon}, best matches first.
    """
    query = urllib.parse.urlencode({
        "name": name, "count": 8, "language": "zh", "format": "json",
    })
    url = "https://geocoding-api.open-meteo.com/v1/search?" + query
    open_fn = opener or (lambda u: urllib.request.urlopen(u, timeout=10))
    with open_fn(url) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    out = []
    for r in data.get("results") or []:
        out.append({
            "name": r.get("name", ""),
            "admin": r.get("admin1", ""),
            "country": r.get("country", ""),
            "lat": r.get("latitude"),
            "lon": r.get("longitude"),
        })
    return out
