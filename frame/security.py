"""Password hashing, sessions, rate limiting, photo tokens."""
import base64
import hashlib
import hmac
import secrets
import threading
import time

PBKDF2_ROUNDS = 200_000


def hash_password(password):
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ROUNDS)
    return "pbkdf2$%d$%s$%s" % (
        PBKDF2_ROUNDS,
        base64.b64encode(salt).decode(),
        base64.b64encode(digest).decode(),
    )


def verify_password(password, stored):
    try:
        _, rounds, salt_b64, digest_b64 = stored.split("$")
        digest = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), base64.b64decode(salt_b64), int(rounds)
        )
        return hmac.compare_digest(digest, base64.b64decode(digest_b64))
    except Exception:
        return False


class Sessions:
    """In-memory admin sessions; cookie holds a random token only."""

    def __init__(self, ttl=30 * 24 * 3600):
        self.ttl = ttl
        self._lock = threading.Lock()
        self._tokens = {}

    def create(self):
        token = secrets.token_urlsafe(32)
        with self._lock:
            self._tokens[token] = time.time() + self.ttl
        return token

    def valid(self, token):
        if not token:
            return False
        with self._lock:
            expiry = self._tokens.get(token)
            if expiry and expiry > time.time():
                return True
            self._tokens.pop(token, None)
            return False

    def destroy(self, token):
        with self._lock:
            self._tokens.pop(token, None)


class RateLimiter:
    """Simple per-IP login throttle: N failures lock the IP briefly."""

    def __init__(self, max_failures=5, window=300, lockout=300):
        self.max_failures = max_failures
        self.window = window
        self.lockout = lockout
        self._lock = threading.Lock()
        self._failures = {}
        self._locked_until = {}

    def allowed(self, ip):
        with self._lock:
            return self._locked_until.get(ip, 0) <= time.time()

    def record_failure(self, ip):
        now = time.time()
        with self._lock:
            hits = [t for t in self._failures.get(ip, []) if now - t < self.window]
            hits.append(now)
            self._failures[ip] = hits
            if len(hits) >= self.max_failures:
                self._locked_until[ip] = now + self.lockout
                self._failures[ip] = []

    def record_success(self, ip):
        with self._lock:
            self._failures.pop(ip, None)
            self._locked_until.pop(ip, None)


def make_photo_token(secret, account, item_id):
    payload = ("%s|%s" % (account, item_id)).encode("utf-8")
    sig = hmac.new(secret.encode(), payload, hashlib.sha256).digest()[:16]
    return base64.urlsafe_b64encode(payload).decode().rstrip("=") + "." + \
        base64.urlsafe_b64encode(sig).decode().rstrip("=")


def parse_photo_token(secret, token):
    try:
        payload_b64, sig_b64 = token.split(".", 1)
        payload = base64.urlsafe_b64decode(payload_b64 + "=" * (-len(payload_b64) % 4))
        sig = base64.urlsafe_b64decode(sig_b64 + "=" * (-len(sig_b64) % 4))
        expected = hmac.new(secret.encode(), payload, hashlib.sha256).digest()[:16]
        if not hmac.compare_digest(sig, expected):
            return None
        account, item_id = payload.decode("utf-8").rsplit("|", 1)
        if not account or not item_id.isdigit():
            return None
        return account, int(item_id)
    except Exception:
        return None
