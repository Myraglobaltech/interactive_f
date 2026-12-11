import asyncio
import math
from typing import List, Dict, Tuple
import config
from calibration import FloorCalibrator

try:
    from rplidar import RPLidar
    LIDAR_AVAILABLE = True
except ImportError:
    LIDAR_AVAILABLE = False


class LidarTracker:
    def __init__(self, calibrator: FloorCalibrator):
        self.calibrator = calibrator
        self.lidar = None
        self.latest_raw_point = {"x_mm": 0.0, "y_mm": 1500.0}

    async def get_points_stream(self):
        # Fallback Simulation Mode
        if config.SIMULATION_MODE or not LIDAR_AVAILABLE:
            t = 0.0
            while True:
                t += 0.04
                x_mm = 1200.0 * math.cos(t)
                y_mm = 1500.0 + 800.0 * math.sin(t)
                self.latest_raw_point = {"x_mm": round(x_mm, 1), "y_mm": round(y_mm, 1)}

                norm = self.calibrator.map_point(x_mm, y_mm)
                pts = [{"x": norm[0], "y": norm[1]}] if norm else []
                yield {"points": pts, "raw_sample": self.latest_raw_point}
                await asyncio.sleep(0.033)

        # Real LiDAR using pure-Python rplidar-roboticia
        self.lidar = RPLidar(port=config.LIDAR_PORT, baudrate=config.LIDAR_BAUDRATE, timeout=3)

        try:
            # iter_scans() har full 360-degree rotation ka list deta hai: [(quality, angle, distance), ...]
            for scan in self.lidar.iter_scans(max_buf_meas=1000):
                points_buffer: List[Dict] = []
                raw_samples: List[Tuple[float, float]] = []

                for (_, angle, distance) in scan:
                    if distance > 0:
                        angle_rad = math.radians(angle)
                        x_mm = distance * math.sin(angle_rad)
                        y_mm = distance * math.cos(angle_rad)

                        if 200 <= distance <= 5000:
                            raw_samples.append((x_mm, y_mm))

                        norm = self.calibrator.map_point(x_mm, y_mm)
                        if norm:
                            points_buffer.append({"x": norm[0], "y": norm[1]})

                if raw_samples:
                    avg_x = sum(p[0] for p in raw_samples) / len(raw_samples)
                    avg_y = sum(p[1] for p in raw_samples) / len(raw_samples)
                    self.latest_raw_point = {"x_mm": round(avg_x, 1), "y_mm": round(avg_y, 1)}

                yield {
                    "points": points_buffer,
                    "raw_sample": self.latest_raw_point
                }
                # Event loop ko yield dein taaki FastAPI WebSocket smooth chale
                await asyncio.sleep(0.01)
        finally:
            self.lidar.stop()
            self.lidar.stop_motor()
            self.lidar.disconnect()