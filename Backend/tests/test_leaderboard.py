import importlib
import os
import tempfile
import unittest
from unittest.mock import patch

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


if __name__ == "__main__":
    unittest.main()
