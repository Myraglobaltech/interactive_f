# LiDAR Hardware Settings
LIDAR_PORT = "/dev/ttyUSB0"   # Windows par "COM3" ya apna port dalein
LIDAR_BAUDRATE = 256000       # A1/older A2: 115200 | A2/A3/S1: 256000 | C1: 460800
SIMULATION_MODE = False       # Testing bina LiDAR ke karni ho toh True karein

# Physical Floor Active Area (in millimeters)
# Projector ke 16:10 ya 4:3 floor projection area ko naap kar yahan dalein
FLOOR_X_MIN = -1500.0
FLOOR_X_MAX = 1500.0
FLOOR_Y_MIN = 500.0
FLOOR_Y_MAX = 2500.0