"""Start as root only to fix /data ownership, then drop to uid 10001."""
import os
import pwd

DATA = os.environ.get("DATA_DIR", "/data")
TARGET_UID = 10001

if os.getuid() == 0:
    os.makedirs(DATA, exist_ok=True)
    for root, dirs, files in os.walk(DATA):
        os.chown(root, TARGET_UID, TARGET_UID)
        for name in files:
            try:
                os.chown(os.path.join(root, name), TARGET_UID, TARGET_UID)
            except OSError:
                pass
    os.setgroups([])
    os.setgid(TARGET_UID)
    os.setuid(TARGET_UID)

os.execvp("python", ["python", "run.py"])
