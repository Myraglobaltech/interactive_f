from pathlib import Path
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List
from calibration import FloorCalibrator
from lidar_service import LidarTracker

app = FastAPI(title="Interactive Floor LiDAR Bridge")
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "Frontend"

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

calibrator = FloorCalibrator()
tracker = LidarTracker(calibrator)
leaderboard_db = []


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


@app.get("/api/leaderboard")
async def get_leaderboard():
    top_scores = sorted(leaderboard_db, key=lambda x: x["score"], reverse=True)[:10]
    return {"leaderboard": top_scores}


@app.post("/api/score")
async def save_score(payload: ScorePayload):
    leaderboard_db.append(payload.model_dump())
    top_scores = sorted(leaderboard_db, key=lambda x: x["score"], reverse=True)[:10]
    return {"status": "saved", "leaderboard": top_scores}


@app.websocket("/ws/lidar")
async def lidar_websocket(websocket: WebSocket):
    await websocket.accept()
    try:
        async for frame in tracker.get_points_stream():
            await websocket.send_json({
                "type": "lidar_frame",
                "points": frame["points"],
                "raw_sample": frame["raw_sample"]
            })
    except WebSocketDisconnect:
        print("Frontend disconnected.")


app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")