[繁體中文](README.md) | [简体中文](README.zh-CN.md) | [English](README.en.md) | [日本語](README.ja.md)

[![Download docker-compose.yml](https://img.shields.io/badge/Download-docker--compose.yml-2ea44f?style=for-the-badge)](https://github.com/mr-muyi-dong/old-ipad-photo-frame/releases/latest/download/docker-compose.yml)

# Old iPad Photo Frame

Turn the old iPad in your drawer into a photo frame: photos play automatically
from Synology Photos, and you pick the people (face recognition) or albums to
show right on the iPad. Includes a clock, weather, and night mode.
Designed for old tablets with very little memory (even an iPad mini 1 / iOS 9 works).

> A tiny self-hosted photo frame for old iPads. Photos come from Synology
> Photos (people/albums selected on the iPad itself), resized server-side so a
> 512 MB iPad mini 1 survives. Clock, Open-Meteo weather, night mode.
> Python 3.12 + Pillow, one Docker container, LAN only.

## Features

- **Photo source**: Synology Photos personal space; pick people or albums; multiple NAS accounts supported (e.g. one for each spouse)
- **Set up on the iPad**: tap the screen, follow the steps to connect your NAS, then use tabs to choose photos (people/albums as thumbnail cards — tap to select), playback options, and weather location
- **Per-device settings**: your mini and Air can show different people at different photo widths
- **Old-tablet friendly**: the server resizes photos to 1024px before sending them; HEIC is converted to JPG automatically (needs pillow-heif, included in the Docker image); the frontend is ES5 with a single image element and no periodic page reloads
- **Clock + weather**: free Open-Meteo weather (no API key), fetched and cached server-side
- **No-repeat shuffle**: shuffle-bag playback — every photo plays once before reshuffling; played thumbnails leave the cache while the next 5 are pre-fetched into a fixed-size rolling buffer, so storage never grows (500 MB cap as backstop)
- **Night mode**: dims automatically during set hours, leaving only a large clock
- **Security**: settings protected by an admin password, NAS password used once to log in and never stored, container runs non-root with a read-only filesystem. See [SECURITY.md](SECURITY.md)

## Requirements

- A machine that can run Docker 24/7: a Synology NAS, Raspberry Pi, or mini PC
- Synology Photos, with people named in the "People" album (for album mode, see Limitations below)
- An old iPad (iOS 9 or later) or any tablet that can open web pages, on the same LAN as the server

## Installation

No programming knowledge needed. The image is prebuilt — installation is just
pulling the image and starting it, no local build.

Image: `ghcr.io/mr-muyi-dong/old-ipad-photo-frame`

### Method A: Synology NAS (most common)

1. Download the single `docker-compose.yml` file from this project.

   [![Download docker-compose.yml](https://img.shields.io/badge/Download-docker--compose.yml-2ea44f?style=for-the-badge)](https://github.com/mr-muyi-dong/old-ipad-photo-frame/releases/latest/download/docker-compose.yml)
2. In DSM, open **File Station**, create a `photo-frame` folder inside the `docker` folder, upload `docker-compose.yml` into it, and create an empty `data` folder inside it as well (without it you will get a "Bind mount failed" error).
3. Open **Container Manager → Project → Create**:
   - Project name: `photo-frame`
   - Path: select the `docker/photo-frame` folder you just created
   - Source: choose "Use existing docker-compose.yml"
4. Click through the wizard. On the "Web portal settings" page, **do not** enable Web Station; just continue.
5. When done, wait for it to pull the image and start (about a minute). A green project status means success.
6. Open `http://<NAS IP>:18080` in a computer browser. Seeing the photo frame screen means it is installed.

### Method B: Regular computer / Raspberry Pi (Docker)

```bash
mkdir photo-frame && cd photo-frame
# Put docker-compose.yml in this folder
docker compose up -d
```

### First-time setup (done on the iPad)

1. Connect the iPad and NAS to the same Wi-Fi. Open `http://<NAS IP>:18080` in Safari.
2. Tap Safari's Share button (square with an up arrow) → **Add to Home Screen** → **Add**, then launch it from the Muyi icon on the home screen for full-screen playback with no address bar (don't play it in a Safari tab; the address bar takes up space). On Android Chrome, use the top-right menu → **Add to Home screen**. The app also reminds you of this step after you save settings.
3. Tap the screen and follow the on-screen steps: step 1, set an admin password (pick your own; you'll need it to change settings later).
4. Step 2, connect the NAS: enter `http://<NAS IP>:5000` as the address and your DSM account and password. The password is used once to log in and is never stored. If family members have accounts too, add them later in the "Accounts" tab.
5. Step 3, enter the settings menu with four tabs: "Photo source" (tap thumbnail cards to pick people or albums), "Playback" (interval and display options), "Weather location" (pick a city), and "Accounts" (manage NAS accounts). When done, tap "Save settings" at the bottom to start playing.
6. On the iPad, go to Settings → General → Auto-Lock → **Never**, keep it plugged in, and leave it.

> People must be named in the Synology Photos "People" album first, or they
> won't appear in settings. Accounts with two-factor authentication cannot log
> in; create a dedicated account (Synology Photos permission only).

### Updating

- Synology: stop the project → Clear → Create → Start; it pulls the new image automatically. Settings and the photo cache live in the `data/` folder and are not deleted.
- Regular Docker: `docker compose pull && docker compose up -d`
- The settings page (Account tab, Software version) shows a notice when a new version is available.

### Troubleshooting

| Symptom | Fix |
|---|---|
| Permission denied '/data/cache' | Old image issue; update to the latest image (permissions are fixed automatically on startup) |
| Page won't load | Check the project is green/running; iPad and NAS on the same Wi-Fi; IP and port 18080 typed correctly |
| Port 18080 already in use | Change the left-hand number in `docker-compose.yml`, e.g. `"18081:8080"`, and use that port in the URL |
| Adding an account fails | The address must include `http://` and `:5000`; the account must not have two-factor authentication; confirm the account has Synology Photos permission |
| People list is empty | Name people in the Synology Photos "People" album first, then reopen settings |
| Photos play a while, then jump back to the home screen | Old iPad ran out of memory: set photo width to 1024, interval to 30 seconds or more, close other apps, set Auto-Lock to Never |
| mini can't connect to Wi-Fi | iPad mini 1 doesn't support WPA3; give it a WPA2 2.4GHz SSID on your router |
| Weather not showing | Make sure the NAS can reach the internet; after picking a city in settings, tap Save |
| Session expired prompt | Just re-add that account; your settings won't be lost |

For AI assistants installing this for you, see [AI-INSTALL.md](AI-INSTALL.md) for step-by-step checkpoints.

## Settings

The settings menu has four tabs; tap "Save settings" at the bottom when done:

| Tab | Contents |
|---|---|
| Photo source | People/album thumbnail cards; tap to select, tap again to deselect; can mix across accounts |
| Playback | Time per photo (10s / 30s / 1min / 5min or custom), fit whole photo or fill screen, shuffle, clock on/off, photo size (1024 recommended for mini, 1536 for Air), night mode hours |
| Weather location | Weather on/off, pick a city or search a place name; coordinates fill in automatically (default Taipei) |
| Accounts | View/remove connected NAS accounts, add family accounts |

## Data and backup

All state lives in `./data/`: `config.json` (settings, admin password hash),
`sid-*.txt` (NAS login sessions, mode 600), `cache/` (resized-photo cache,
500MB cap by default, adjustable via `CACHE_MAX_MB`). To back up, copy `data/`;
deleting `data/` resets everything.

## Known limitations (honest list)

- **Album API not verified on a real NAS**: people mode is tested; the album
  list uses `SYNO.Foto.Browse.Album`. If your DSM version doesn't support it,
  the album section will be empty, but people playback is unaffected. Test
  reports welcome.
- **HEIC**: the Docker image includes pillow-heif for conversion; on some CPU
  architectures where it can't install, HEIC photos are skipped and logged,
  and other photos play normally.
- **Accounts with two-factor authentication cannot log in**: create a
  dedicated account in DSM (Synology Photos permission only, no 2FA) for the frame.
- **Login sessions expire**: settings will prompt you when this happens; just
  re-add the account.
- **Personal space only**; Synology Photos shared space is not supported.
- **Do not forward port 18080 to the internet** — this is a LAN appliance. See SECURITY.md.

## Development

```bash
pip install Pillow
python3 -m unittest discover -s tests -v
PORT=18080 DATA_DIR=./data python3 run.py   # http://127.0.0.1:18080
```

Tech: Python 3.12 standard library + Pillow (the only dependency), native ES5
frontend, no frameworks, no external fonts or assets; runs on iOS 9 Safari.

## License

MIT, see [LICENSE](LICENSE).
