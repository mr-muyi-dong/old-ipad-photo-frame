"""Server-side resize + disk cache.

Old iPads die decoding 4000px photos. The server shrinks every photo to
the width the device asked for (default 1024) and caches the result.
HEIC is converted when pillow-heif is installed; otherwise the photo is
skipped with a clear log line instead of crashing playback.
"""
import hashlib
import io
import logging
import os
from pathlib import Path

from PIL import Image, ImageOps

log = logging.getLogger("frame.images")

try:
    import pillow_heif
    pillow_heif.register_heif_opener()
    HEIC_SUPPORTED = True
except Exception:
    HEIC_SUPPORTED = False


class ImageError(Exception):
    pass


def cache_key(account, item_id, width):
    return hashlib.sha256(("%s|%s|%s" % (account, item_id, width)).encode()).hexdigest()


def resize_bytes(raw, width):
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except Exception as exc:
        raise ImageError("無法解碼照片（HEIC 支援=%s）：%s" % (HEIC_SUPPORTED, exc))
    img = ImageOps.exif_transpose(img)
    if img.mode not in ("RGB", "L"):
        img = img.convert("RGB")
    if img.width > width:
        height = max(1, round(img.height * width / img.width))
        img = img.resize((width, height), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=82, optimize=True)
    return buf.getvalue()


class ImageCache:
    def __init__(self, cache_dir, max_bytes=500 * 1024 * 1024):
        self.dir = Path(cache_dir)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.max_bytes = max_bytes

    def path_for(self, account, item_id, width):
        return self.dir / (cache_key(account, item_id, width) + ".jpg")

    def get(self, account, item_id, width):
        path = self.path_for(account, item_id, width)
        if path.exists():
            os.utime(path, None)
            return path.read_bytes()
        return None

    def put(self, account, item_id, width, data):
        path = self.path_for(account, item_id, width)
        tmp = path.with_suffix(".tmp")
        tmp.write_bytes(data)
        os.replace(tmp, path)
        self._evict()
        return data

    def delete(self, account, item_id):
        """Delete every cached width variant of one photo. Returns count.

        Filenames are hashes, so variants are found by recomputing the
        key for each plausible width (512-2048, the server's clamp).
        """
        removed = 0
        for width in range(512, 2049):
            path = self.path_for(account, item_id, width)
            try:
                path.unlink()
                removed += 1
            except FileNotFoundError:
                pass
        return removed

    def _evict(self):
        files = sorted(self.dir.glob("*.jpg"), key=lambda p: p.stat().st_mtime)
        total = sum(p.stat().st_size for p in files)
        for path in files:
            if total <= self.max_bytes:
                break
            total -= path.stat().st_size
            path.unlink(missing_ok=True)


_PLACEHOLDER = None


def placeholder_bytes():
    """Small neutral JPEG shown when a person/album has no cover photo."""
    global _PLACEHOLDER
    if _PLACEHOLDER is None:
        img = Image.new("RGB", (320, 240), (52, 52, 78))
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=80)
        _PLACEHOLDER = buf.getvalue()
    return _PLACEHOLDER
