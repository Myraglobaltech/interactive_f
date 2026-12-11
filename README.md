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

Open `http://localhost:8000`. Set `SIMULATION_MODE` to `false` and configure
`LIDAR_PORT` (for example, `COM3` on Windows) to use a connected LiDAR.

## Deploy

Configure the deployment service's working/root directory as `Backend`, install
dependencies with `pip install -r requirements.txt`, and use this start command:

```sh
uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}
```

For a cloud demo without a physical sensor, set the service environment variable
`SIMULATION_MODE=true`. To use real hardware, deploy the backend on a machine
that can access the LiDAR and set `SIMULATION_MODE=false`, `LIDAR_PORT`, and,
if needed, `LIDAR_BAUDRATE`.

Leaderboard scores are stored in `Backend/leaderboard.sqlite3` by default.
Set `LEADERBOARD_DB_PATH` to a persistent disk path on the deployment service
if scores should survive redeployments or instance replacement.

The Python virtual environment (`.venv`) is local-only and should not be
uploaded; the service installs dependencies from `requirements.txt`.

## GitHub Pages preview

The root `index.html` redirects to `Frontend/`, allowing GitHub Pages to show
the game UI. The static preview supports mouse and touch input, but LiDAR,
calibration saving, and server-backed scores require a running backend. On
small screens, the game menu becomes a responsive, page-scrollable layout.
