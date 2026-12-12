import importlib
import os
import tempfile
import unittest
from unittest.mock import patch

from fastapi import WebSocketDisconnect
from fastapi.testclient import TestClient


class LeaderboardTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        database_path = os.path.join(self.temp_dir.name, "scores.sqlite3")
        self.environment = patch.dict(os.environ, {"LEADERBOARD_DB_PATH": database_path})
        self.environment.start()
        self.main = importlib.import_module("main")
        self.main = importlib.reload(self.main)

    def tearDown(self):
        self.environment.stop()
        importlib.reload(self.main)
        self.temp_dir.cleanup()

    def test_scores_persist_and_leaderboard_returns_top_ten(self):
        with TestClient(self.main.app) as client:
            for score in range(12):
                response = client.post(
                    "/api/score",
                    json={
                        "game_title": "Animal Creature",
                        "mode": "single",
                        "player_name": f"Player {score}",
                        "score": score,
                        "level": 1,
                        "aspect_ratio": "16:10",
                    },
                )
                self.assertEqual(response.status_code, 200)

        self.main = importlib.reload(self.main)
        with TestClient(self.main.app) as client:
            leaderboard = client.get("/api/leaderboard").json()["leaderboard"]

        self.assertEqual([entry["score"] for entry in leaderboard], list(range(11, 1, -1)))
        self.assertTrue(all(entry["game_title"] == "Animal Creature" for entry in leaderboard))

    def test_road_racing_score_is_returned_even_when_outside_global_top_ten(self):
        with TestClient(self.main.app) as client:
            for score in range(100, 1100, 100):
                client.post(
                    "/api/score",
                    json={
                        "game_title": "Dragon Dash",
                        "mode": "single",
                        "player_name": "Other Player",
                        "score": score,
                        "level": 1,
                        "aspect_ratio": "16:10",
                    },
                )

            response = client.post(
                "/api/score",
                json={
                    "game_title": "Road Racing",
                    "mode": "single",
                    "player_name": "Road Player",
                    "score": 50,
                    "level": 1,
                    "aspect_ratio": "16:10",
                },
            )
            game_leaderboard = response.json()["game_leaderboard"]
            leaderboards_by_game = response.json()["leaderboards_by_game"]
            categories_response = client.get("/api/leaderboard/categories")
            filtered_response = client.get(
                "/api/leaderboard",
                params={"game_title": "Road Racing"},
            )
            global_leaderboard = client.get("/api/leaderboard").json()["leaderboard"]

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(game_leaderboard), 1)
        self.assertEqual(game_leaderboard[0]["game_title"], "Road Racing")
        self.assertEqual(game_leaderboard[0]["score"], 50)
        self.assertIn("Dragon Dash", leaderboards_by_game)
        self.assertEqual(
            leaderboards_by_game["Road Racing"][0]["score"],
            50,
        )
        self.assertEqual(
            categories_response.json()["leaderboards_by_game"],
            leaderboards_by_game,
        )
        self.assertEqual(
            filtered_response.json()["leaderboard"],
            game_leaderboard,
        )
        self.assertFalse(any(entry["game_title"] == "Road Racing" for entry in global_leaderboard))

    def test_health_endpoint_reports_simulation_mode(self):
        with patch.object(self.main.config, "SIMULATION_MODE", True):
            with TestClient(self.main.app) as client:
                response = client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {"status": "ok", "lidar_mode": "simulation"},
        )

    def test_health_endpoint_reports_offline_until_sensor_is_active(self):
        with patch.object(self.main.config, "SIMULATION_MODE", False):
            with patch.object(self.main.tracker, "lidar", None):
                with TestClient(self.main.app) as client:
                    response = client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {"status": "ok", "lidar_mode": "offline"},
        )

    def test_health_endpoint_reports_hardware_when_sensor_is_active(self):
        with patch.object(self.main.config, "SIMULATION_MODE", False):
            with patch.object(self.main.tracker, "lidar", object()):
                with TestClient(self.main.app) as client:
                    response = client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "lidar_mode": "hardware"})

    def test_lidar_websocket_closes_without_simulating_when_driver_is_missing(self):
        with patch.object(self.main.config, "SIMULATION_MODE", False):
            with patch.object(self.main, "LIDAR_AVAILABLE", False):
                with patch("lidar_service.LIDAR_AVAILABLE", False):
                    with TestClient(self.main.app) as client:
                        with client.websocket_connect("/ws/lidar") as websocket:
                            with self.assertRaises(WebSocketDisconnect) as disconnected:
                                websocket.receive_json()

        self.assertEqual(disconnected.exception.code, 1011)

    def test_lidar_websocket_closes_when_configured_sensor_is_unavailable(self):
        with patch.object(self.main.config, "SIMULATION_MODE", False):
            with patch.object(self.main.config, "LIDAR_PORT", "COM_NO_SENSOR"):
                with TestClient(self.main.app) as client:
                    with client.websocket_connect("/ws/lidar") as websocket:
                        with self.assertRaises(WebSocketDisconnect) as disconnected:
                            websocket.receive_json()

        self.assertEqual(disconnected.exception.code, 1011)
        self.assertIsNone(self.main.tracker.lidar)

    def test_lidar_websocket_streams_simulated_frames(self):
        with patch.object(self.main.config, "SIMULATION_MODE", True):
            with TestClient(self.main.app) as client:
                with client.websocket_connect("/ws/lidar") as websocket:
                    frame = websocket.receive_json()

        self.assertEqual(frame["type"], "lidar_frame")
        self.assertIsInstance(frame["points"], list)
        self.assertEqual(len(frame["blobs"]), 2)
        self.assertEqual(len(frame["raw_blobs"]), 2)
        self.assertIn("raw_sample", frame)
        self.assertIn("background", frame)
        self.assertTrue(frame["simulated"])

    def test_empty_floor_capture_requires_hardware(self):
        with patch.object(self.main.config, "SIMULATION_MODE", True):
            with TestClient(self.main.app) as client:
                response = client.post("/api/calibration/background")

        self.assertEqual(response.status_code, 409)

    def test_api_allows_github_pages_origin(self):
        with TestClient(self.main.app) as client:
            response = client.options(
                "/api/leaderboard",
                headers={
                    "Origin": "https://myraglobaltech.github.io",
                    "Access-Control-Request-Method": "GET",
                },
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["access-control-allow-origin"], "*")


if __name__ == "__main__":
    unittest.main()
