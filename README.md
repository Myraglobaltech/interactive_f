# Interactive Floor

The FastAPI backend serves both the API and the frontend, so the app can be
deployed as one service and the browser connects to the same host for HTTP and
WebSocket requests.

## Run locally

From the project root, install the backend dependencies and start the app:

```powershell
cd Backend
python -m pip install -r requirements.txt
$env:SIMULATION_MODE = "true"
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Open `http://localhost:8000`. LiDAR simulation is enabled by default. Set
`SIMULATION_MODE=false` and configure `LIDAR_PORT` (for example, `COM3` on
Windows) to use a connected LiDAR.

With a physical LiDAR connected, choose **Calibrate Floor** in the game UI.
Optionally capture an empty-floor baseline first to filter static walls and
furniture, then step on each marked corner and capture it. The corner mapping
and empty-floor baseline are stored together in `Backend/calibration.json`.

## Deploy

Configure the deployment service's working/root directory as `Backend`, install
dependencies with `pip install -r requirements.txt`, and use this start command:

```sh
uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}
```

For a cloud demo without a physical sensor, the backend defaults to simulation
mode. To use real hardware, deploy the backend on a machine that can access the
LiDAR and set `SIMULATION_MODE=false`, `LIDAR_PORT`, and, if needed,
`LIDAR_BAUDRATE`.

Leaderboard scores are stored in `Backend/leaderboard.sqlite3` by default.
Set `LEADERBOARD_DB_PATH` to a persistent disk path on the deployment service
if scores should survive redeployments or instance replacement.

The Python virtual environment (`.venv`) is local-only and should not be
uploaded; the service installs dependencies from `requirements.txt`.

The backend health check is available at `/health`. When hosting the frontend
separately (for example, on GitHub Pages), set `window.FLOOR_BACKEND_URL` in
`Frontend/index.html` to the backend origin, such as
`https://your-service.onrender.com`. Leave it blank when the frontend is served
by FastAPI from the same origin.

## GitHub Pages preview

The root `index.html` redirects to `Frontend/`, allowing GitHub Pages to show
the game UI. The static preview supports mouse and touch input, but LiDAR,
calibration saving, and server-backed scores require a running backend. Configure
`window.FLOOR_BACKEND_URL` to connect that preview to the backend. On small
screens, the game menu becomes a responsive, page-scrollable layout.
