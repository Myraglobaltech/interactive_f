import os
import sqlite3
from contextlib import closing
from pathlib import Path
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional
from calibration import FloorCalibrator
import config
from lidar_service import LIDAR_AVAILABLE, LidarTracker, RPLidarException

app = FastAPI(title="Interactive Floor LiDAR Bridge")
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "Frontend"
LEADERBOARD_DB_PATH = Path(
    os.getenv("LEADERBOARD_DB_PATH", Path(__file__).resolve().with_name("leaderboard.sqlite3"))
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

calibrator = FloorCalibrator()
tracker = LidarTracker(calibrator)


def initialize_leaderboard_db():
    LEADERBOARD_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(LEADERBOARD_DB_PATH, timeout=5)) as connection:
        with connection:
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS leaderboard (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    game_title TEXT NOT NULL,
                    mode TEXT NOT NULL,
                    player_name TEXT NOT NULL,
                    score INTEGER NOT NULL,
                    level INTEGER NOT NULL,
                    aspect_ratio TEXT NOT NULL
                )
                """
            )


def get_top_scores(game_title: Optional[str] = None):
    game_filter = "WHERE game_title = ?" if game_title else ""
    parameters = (game_title,) if game_title else ()
    with closing(sqlite3.connect(LEADERBOARD_DB_PATH, timeout=5)) as connection:
        connection.row_factory = sqlite3.Row
        rows = connection.execute(
            f"""
            SELECT game_title, mode, player_name, score, level, aspect_ratio
            FROM leaderboard
            {game_filter}
            ORDER BY score DESC, id ASC
            LIMIT 10
            """,
            parameters,
        ).fetchall()
    return [dict(row) for row in rows]


def get_leaderboards_by_game():
    with closing(sqlite3.connect(LEADERBOARD_DB_PATH, timeout=5)) as connection:
        connection.row_factory = sqlite3.Row
        rows = connection.execute(
            """
            WITH ranked_scores AS (
                SELECT
                    game_title,
                    mode,
                    player_name,
                    score,
                    level,
                    aspect_ratio,
                    ROW_NUMBER() OVER (
                        PARTITION BY game_title
                        ORDER BY score DESC, id ASC
                    ) AS rank
                FROM leaderboard
            )
            SELECT game_title, mode, player_name, score, level, aspect_ratio
            FROM ranked_scores
            WHERE rank <= 10
            ORDER BY game_title, score DESC
            """
        ).fetchall()

    leaderboards = {}
    for row in rows:
        leaderboards.setdefault(row["game_title"], []).append(dict(row))
    return leaderboards


initialize_leaderboard_db()


@app.get("/health")
async def health_check():
    if config.SIMULATION_MODE:
        lidar_mode = "simulation"
    elif tracker.lidar is None:
        lidar_mode = "offline"
    else:
        lidar_mode = "hardware"
    return {
        "status": "ok",
        "lidar_mode": lidar_mode,
    }


class CalibrationPayload(BaseModel):
    corners: List[List[float]]


class ScorePayload(BaseModel):
    game_title: str
    mode: str          # "single" or "multi"
    player_name: str
    score: int
    level: int
    aspect_ratio: str


@app.get("/api/calibration")
async def get_calibration():
    return {"corners": calibrator.src_corners.tolist()}


@app.post("/api/calibration")
async def save_calibration(payload: CalibrationPayload):
    calibrator.set_corners(payload.corners)
    return {"status": "calibrated", "corners": calibrator.src_corners.tolist()}


@app.post("/api/calibration/background")
async def capture_calibration_background():
    if config.SIMULATION_MODE or not LIDAR_AVAILABLE or tracker.lidar is None:
        raise HTTPException(
            status_code=409,
            detail="Empty-floor capture requires a connected LiDAR sensor.",
        )
    try:
        tracker.start_background_capture()
    except RuntimeError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return {"status": "capturing", **tracker.background_status()}


@app.get("/api/leaderboard")
async def get_leaderboard(game_title: Optional[str] = None):
    return {"leaderboard": get_top_scores(game_title)}


@app.get("/api/leaderboard/categories")
async def get_leaderboard_categories():
    return {"leaderboards_by_game": get_leaderboards_by_game()}


@app.post("/api/score")
async def save_score(payload: ScorePayload):
    score = payload.model_dump()
    with closing(sqlite3.connect(LEADERBOARD_DB_PATH, timeout=5)) as connection:
        with connection:
            connection.execute(
                """
                INSERT INTO leaderboard (
                    game_title, mode, player_name, score, level, aspect_ratio
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    score["game_title"],
                    score["mode"],
                    score["player_name"],
                    score["score"],
                    score["level"],
                    score["aspect_ratio"],
                ),
            )
    return {
        "status": "saved",
        "leaderboard": get_top_scores(),
        "game_leaderboard": get_top_scores(score["game_title"]),
        "leaderboards_by_game": get_leaderboards_by_game(),
    }


@app.websocket("/ws/lidar")
async def lidar_websocket(websocket: WebSocket):
    await websocket.accept()
    try:
        async for frame in tracker.get_points_stream():
            await websocket.send_json({
                "type": "lidar_frame",
                "points": frame["points"],
                "blobs": frame["blobs"],
                "raw_blobs": frame.get("raw_blobs", []),
                "raw_sample": frame["raw_sample"],
                "background": frame.get("background"),
                "simulated": config.SIMULATION_MODE,
            })
    except WebSocketDisconnect:
        print("Frontend disconnected.")
    except (OSError, RuntimeError, RPLidarException) as error:
        print(f"LiDAR unavailable: {error}")
        await websocket.close(code=1011, reason="LiDAR offline")


app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")