# Interactive Floor

The FastAPI backend serves both the API and the frontend, so the app can be
deployed as one service and the browser connects to the same host for HTTP and
WebSocket requests.

## Ocean Rescue

Ocean Rescue adds a 180-second underwater rescue game to the frontend launcher.
Players collect ocean waste, help sea creatures, and protect coral while
avoiding hazards. It uses the existing canvas game loop and score API, with
animated lettering, particles, generated background music, and sound effects.
Mouse, touch, and supported floor-tracking inputs work with the existing solo
and two-player modes.

## Find Me!

Find Me! adds the supplied 16:10 canvas game to the frontend launcher. Its
standalone renderer, icon artwork, animations, sound, solo/two-player menu, and
60-second game loop stay in `Frontend/games/find_me.html`; the
`Frontend/games/find_me.js` adapter forwards floor-tracking input to that game
and lets its own setup and timer remain in control.

## Lily Pond Tic Tac Toe

Lily Pond Tic Tac Toe is registered through `Frontend/games/lily_tic_tac_toe.js`.
Its Three.js scene, game rules, and input handling live in
`Frontend/games/lily_tic_tac_toe/`; the vendored Three.js module is mapped from
`Frontend/index.html` so the game runs without a package install or build step.

## Run locally

From the project root, install the backend dependencies and start the app:

```powershell
cd Backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Open `http://localhost:8000`. The app shows LiDAR Offline and does not generate
simulated player input unless a real sensor is sending frames. To explicitly
enable simulation for development, set `SIMULATION_MODE=true`. To use a real
LiDAR, leave simulation disabled and configure `LIDAR_PORT` (for example,
`COM3` on Windows).

## Admin settings

The Settings menu and its Calibration, Fullscreen, and Leaderboard Settings
items are visible to everyone. Enter the admin password to enable them for the
current browser tab; closing the tab clears the session. Calibration writes are
also protected by a backend-issued expiring token.

Generate a PBKDF2-SHA256 password hash from `Backend`:

```powershell
python hash_admin_password.py
```

Copy the printed `ADMIN_PASSWORD_HASH=...` line into `Backend/.env` for local
development, or set `ADMIN_PASSWORD_HASH` in the deployment environment. Do
not put the plain password or the hash in frontend files or commit `.env`.
For local development, start the backend with:

```powershell
uvicorn main:app --host 0.0.0.0 --port 8000
```

The backend automatically loads `Backend/.env` at startup. The hash value uses
600,000 PBKDF2-SHA256 iterations and a random salt. Admin unlock is unavailable
until `ADMIN_PASSWORD_HASH` is configured. Restart the backend after changing
`.env`.

With a physical LiDAR connected and settings unlocked, choose **Calibration**
from the Settings menu. Optionally capture an empty-floor baseline first to
filter static walls and furniture, then step on each marked corner and capture
it. The corner mapping and empty-floor baseline are stored together in
`Backend/calibration.json`.

## Deploy

Configure the deployment service's working/root directory as `Backend`, install
dependencies with `pip install -r requirements.txt`, and use this start command:

```sh
uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}
```

Simulation is disabled by default, so a deployment without an attached LiDAR
reports Offline and supplies no player input. To use real hardware, deploy the
backend on a machine that can access the LiDAR and set `LIDAR_PORT` and, if
needed, `LIDAR_BAUDRATE`. Set `SIMULATION_MODE=true` only for an intentional
development simulation.

Leaderboard scores are stored in `Backend/leaderboard.sqlite3` by default.
Set `LEADERBOARD_DB_PATH` to a persistent disk path on the deployment service
if scores should survive redeployments or instance replacement.
The score-save response also includes the saved game's top ten as
`game_leaderboard`; `GET /api/leaderboard?game_title=Road%20Racing` returns
Road Racing scores without filtering out lower scores behind other games.
`GET /api/leaderboard/categories` returns the top ten grouped by game. The
game-over screen shows each game's top three and always highlights the run
that just ended.

The Python virtual environment (`.venv`) is local-only and should not be
uploaded; the service installs dependencies from `requirements.txt`.

The backend health check is available at `/health`. The frontend is configured
to use `https://interactive-f.onrender.com` for API, calibration, score, and
LiDAR WebSocket requests. If the frontend is served by FastAPI from the same
origin, `window.FLOOR_BACKEND_URL` in `Frontend/index.html` can be left blank.

## GitHub Pages preview

The root `index.html` redirects to `Frontend/`, allowing GitHub Pages to show
the game UI. The static preview supports mouse and touch input, but LiDAR,
calibration saving, and server-backed scores require a running backend. It uses
the configured Render backend above. On small screens, the game menu becomes a
responsive, page-scrollable layout.
