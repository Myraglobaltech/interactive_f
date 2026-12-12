const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const floorContainer = document.getElementById("floor-container");
const ratioSelect = document.getElementById("ratio-select");
const fullscreenBtn = document.getElementById("fullscreen-btn");
const menuBtn = document.getElementById("menu-btn");
const soundBtn = document.getElementById("sound-btn");
const lidarStatus = document.getElementById("lidar-status");

// Overlays
const launcherOverlay = document.getElementById("launcher-overlay");
const gamesGrid = document.getElementById("games-grid");
const setupOverlay = document.getElementById("setup-overlay");
const gameoverOverlay = document.getElementById("gameover-overlay");
const gameHud = document.getElementById("game-hud");
const levelupBanner = document.getElementById("levelup-banner");

// Setup Form Elements
const setupGameTitle = document.getElementById("setup-game-title");
const modeSingleBtn = document.getElementById("mode-single-btn");
const modeMultiBtn = document.getElementById("mode-multi-btn");
const p1NameInput = document.getElementById("p1-name-input");
const p2NameInput = document.getElementById("p2-name-input");
const p2InputGroup = document.getElementById("p2-input-group");
const startGameBtn = document.getElementById("start-game-btn");
const cancelSetupBtn = document.getElementById("cancel-setup-btn");

// HUD Elements
const hudP1Name = document.getElementById("hud-p1-name");
const hudP1Score = document.getElementById("hud-p1-score");
const hudP2Container = document.getElementById("hud-p2-container");
const hudP2Name = document.getElementById("hud-p2-name");
const hudP2Score = document.getElementById("hud-p2-score");
const hudGameTitle = document.getElementById("hud-game-title");
const hudLevel = document.getElementById("hud-level");
const hudTimer = document.getElementById("hud-timer");

// Game Over Elements
const winnerAnnouncement = document.getElementById("winner-announcement");
const finalScoresSummary = document.getElementById("final-scores-summary");
const leaderboardList = document.getElementById("leaderboard-list");
const leaderboardTitle = document.getElementById("leaderboard-title");
const leaderboardStatus = document.getElementById("leaderboard-status");
const backendBaseUrl = String(window.FLOOR_BACKEND_URL || "").trim().replace(/\/+$/, "");

function backendUrl(path) {
  return new URL(path, backendBaseUrl || window.location.origin);
}
const playAgainBtn = document.getElementById("play-again-btn");
const gameoverMenuBtn = document.getElementById("gameover-menu-btn");

// Calibration Elements
const calibrateBtn = document.getElementById("calibrate-btn");
const calibOverlay = document.getElementById("calibration-overlay");
const calibInstruction = document.getElementById("calib-instruction");
const rawCoordsDisplay = document.getElementById("raw-coords");
const captureCornerBtn = document.getElementById("capture-corner-btn");
const cancelCalibBtn = document.getElementById("cancel-calib-btn");
const captureBackgroundBtn = document.getElementById("capture-background-btn");
const backgroundStatus = document.getElementById("background-status");

const CORNER_NAMES = [
  "Corner 1 (Top-Left)",
  "Corner 2 (Top-Right)",
  "Corner 3 (Bottom-Right)",
  "Corner 4 (Bottom-Left)"
];

// Session State
let selectedGameId = null;
let currentGame = null;
let gameMode = "single";
let p1Name = "Player 1";
let p2Name = "Player 2";
let p1Score = 0;
let p2Score = 0;
let level = 1;
let timeLeft = 60;
let timerInterval = null;
let isGameActive = false;

// Sensor & Input State
let lidarConnected = false;
let lidarSimulated = false;
let lidarPoints = [];
let lidarBlobs = [];
let lidarRawBlobs = [];
let pointerPoints = [];
let latestRawSample = { x_mm: 0, y_mm: 0 };
let isCalibrating = false;
let currentCornerStep = 0;
let capturedCorners = [];
let backgroundStatusMessageExpiry = 0;

// Sound Mute / Unmute Button
soundBtn.addEventListener("click", () => {
  const isMuted = window.SFX.toggleMute();
  soundBtn.textContent = isMuted ? "🔇 Sound: OFF" : "🔊 Sound: ON";
});

// 1. Build 9-Game Launcher Cards
const gameList = Object.values(window.FLOOR_GAMES || {});
const cardHoverTimers = {};

gameList.forEach((game) => {
  const card = document.createElement("div");
  card.className = "game-card";
  card.dataset.gameId = game.id;
  card.innerHTML = `
    <div class="icon">${game.icon}</div>
    <div class="title">${game.title}</div>
    <div class="desc">${game.desc}</div>
    <div class="foot-progress" id="prog-${game.id}"></div>
  `;
  card.addEventListener("click", () => {
    window.SFX.init();
    openPlayerSetup(game.id);
  });
  gamesGrid.appendChild(card);
  cardHoverTimers[game.id] = 0;
});

// 2. Player Name & Single/Multi Setup Screen
function openPlayerSetup(gameId) {
  selectedGameId = gameId;
  const game = window.FLOOR_GAMES[gameId];
  const singlePlayerOnly = game.id === "road_racing";
  modeMultiBtn.disabled = singlePlayerOnly;
  if (singlePlayerOnly) {
    gameMode = "single";
    window.gameMode = "single";
    modeSingleBtn.classList.add("active");
    modeMultiBtn.classList.remove("active");
    p2InputGroup.classList.add("hidden");
  }
  setupGameTitle.textContent = `${game.icon} ${game.title}`;
  launcherOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  setupOverlay.classList.remove("hidden");
}

modeSingleBtn.addEventListener("click", () => {
  gameMode = "single";
  window.gameMode = "single";
  modeSingleBtn.classList.add("active");
  modeMultiBtn.classList.remove("active");
  p2InputGroup.classList.add("hidden");
});

modeMultiBtn.addEventListener("click", () => {
  gameMode = "multi";
  window.gameMode = "multi";
  modeMultiBtn.classList.add("active");
  modeSingleBtn.classList.remove("active");
  p2InputGroup.classList.remove("hidden");
});

cancelSetupBtn.addEventListener("click", showLauncher);

startGameBtn.addEventListener("click", () => {
  window.SFX.init();
  p1Name = p1NameInput.value.trim() || "Player 1";
  p2Name = p2NameInput.value.trim() || "Player 2";
  window.gameMode = gameMode;
  window.p1Name = p1Name;
  window.p2Name = p2Name;
  startActualGame(selectedGameId);
});

// 3. Start Game, Level Up & 60s Timer
function startActualGame(gameId) {
  const game = window.FLOOR_GAMES[gameId];
  if (!game) return;

  if (currentGame && currentGame.stop) currentGame.stop();
  currentGame = game;
  p1Score = 0;
  p2Score = 0;
  level = 1;
  timeLeft = 60;
  isGameActive = true;

  hudGameTitle.textContent = game.title;
  hudP1Name.textContent = p1Name;
  hudP1Score.textContent = "0";
  hudLevel.textContent = "1";
  hudTimer.textContent = "60";

  if (gameMode === "multi") {
    hudP2Container.classList.remove("hidden");
    hudP2Name.textContent = p2Name;
    hudP2Score.textContent = "0";
  } else {
    hudP2Container.classList.add("hidden");
  }

  setupOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  launcherOverlay.classList.add("hidden");
  gameHud.classList.toggle("hidden", game.id === "dragon_dash");
  menuBtn.classList.remove("hidden");

  window.SFX.pop();
  if (currentGame.init) currentGame.init();

  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!isGameActive || isCalibrating) return;
    timeLeft--;
    hudTimer.textContent = timeLeft;
    if (timeLeft <= 0) {
      endGame();
    }
  }, 1000);
}

function triggerLevelUp(newLevel) {
  level = newLevel;
  hudLevel.textContent = level;
  window.SFX.levelUp();
  levelupBanner.textContent = `🚀 LEVEL ${level}!`;
  levelupBanner.classList.remove("hidden");
  setTimeout(() => levelupBanner.classList.add("hidden"), 1400);
}

function handleScore(pts, hitX = 0.5) {
  if (!isGameActive) return;

  if (gameMode === "multi" && hitX >= 0.5) {
    p2Score = Math.max(0, p2Score + pts);
    hudP2Score.textContent = p2Score;
  } else {
    p1Score = Math.max(0, p1Score + pts);
    hudP1Score.textContent = p1Score;
  }

  const totalScore = p1Score + p2Score;
  const calculatedLevel = currentGame && currentGame.id === "road_racing"
    ? currentGame.level
    : Math.floor(totalScore / 100) + 1;
  if (calculatedLevel > level) {
    triggerLevelUp(calculatedLevel);
  }
}

// 4. Game Over & Save Score to FastAPI Leaderboard
async function endGame(customResult = null) {
  const finishedGame = currentGame;
  if (!finishedGame) return;
  isGameActive = false;
  clearInterval(timerInterval);
  if (finishedGame.stop) finishedGame.stop();
  window.SFX.gameOver();
  gameHud.classList.add("hidden");
  gameoverOverlay.classList.remove("hidden");

  if (customResult && customResult.bomb) {
    if (gameMode === "single") {
      winnerAnnouncement.textContent = "💥 BOOM! You lost";
      finalScoresSummary.innerHTML = `
        <div><strong>Final Score:</strong> ${p1Score} pts</div>
      `;
    } else {
      winnerAnnouncement.textContent = `🏆 Winner: ${customResult.winnerName}!`;
      finalScoresSummary.innerHTML = `
        <div><strong>${p1Name}:</strong> ${p1Score} pts | <strong>${p2Name}:</strong> ${p2Score} pts</div>
        <div><strong>💥 ${customResult.loserName} touched the bomb</strong></div>
      `;
    }
  } else if (gameMode === "single") {
    winnerAnnouncement.textContent = `Great Job, ${p1Name}!`;
    finalScoresSummary.innerHTML = `
      <div><strong>Final Score:</strong> ${p1Score} pts</div>
      <div><strong>Level Reached:</strong> Level ${level}</div>
    `;
  } else {
    let winnerMsg = "🤝 It's a Tie!";
    if (p1Score > p2Score) winnerMsg = `🏆 Winner: ${p1Name}!`;
    else if (p2Score > p1Score) winnerMsg = `🏆 Winner: ${p2Name}!`;

    winnerAnnouncement.textContent = winnerMsg;
    finalScoresSummary.innerHTML = `
      <div><strong>${p1Name}:</strong> ${p1Score} pts | <strong>${p2Name}:</strong> ${p2Score} pts</div>
      <div><strong>Team Level Reached:</strong> Level ${level}</div>
    `;
  }

  const bestPlayer = gameMode === "multi" && p2Score > p1Score ? p2Name : p1Name;
  const bestScore = Math.max(p1Score, p2Score);
  const currentRun = { player_name: bestPlayer, score: bestScore, level };

  try {
    const res = await fetch(backendUrl("/api/score"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        game_title: finishedGame.title,
        mode: gameMode,
        player_name: bestPlayer,
        score: bestScore,
        level: level,
        aspect_ratio: ratioSelect.value
      })
    });
    if (!res.ok) throw new Error(`Score save failed (${res.status})`);
    const data = await res.json();
    leaderboardTitle.textContent = "🏆 Scores by Game";
    leaderboardStatus.textContent = "";
    renderLeaderboard(data.leaderboards_by_game || {}, finishedGame.title, currentRun);
  } catch (error) {
    console.error("Could not save the score to the backend:", error);
    leaderboardTitle.textContent = "🏆 Scores by Game";
    leaderboardStatus.textContent =
      "Could not confirm the save. Your current run is shown below.";
    renderLeaderboard({}, finishedGame.title, currentRun);
  }
}

function renderLeaderboard(leaderboardsByGame, currentGameTitle, currentRun) {
  leaderboardList.replaceChildren();

  for (const game of Object.values(window.FLOOR_GAMES || {})) {
    const category = document.createElement("section");
    category.className = "leaderboard-category";

    const heading = document.createElement("h4");
    heading.textContent = `${game.icon} ${game.title}`;
    category.appendChild(heading);

    const scores = (leaderboardsByGame[game.title] || []).slice(0, 3);
    if (game.title === currentGameTitle) {
      const currentIndex = scores.findIndex(
        score =>
          score.player_name === currentRun.player_name &&
          score.score === currentRun.score &&
          score.level === currentRun.level
      );
      if (currentIndex >= 0) {
        scores[currentIndex].isCurrentRun = true;
      } else {
        scores.push({ ...currentRun, isCurrentRun: true });
      }
    }

    if (!scores.length) {
      const emptyState = document.createElement("p");
      emptyState.className = "leaderboard-empty";
      emptyState.textContent = "No scores yet";
      category.appendChild(emptyState);
    } else {
      const list = document.createElement("ol");
      for (const score of scores) {
        const row = document.createElement("li");
        if (score.isCurrentRun) row.classList.add("current-run");

        const player = document.createElement("span");
        player.textContent = `${score.player_name}${score.isCurrentRun ? " — Current run" : ""}`;
        const points = document.createElement("strong");
        points.textContent = `${score.score} pts · Lvl ${score.level}`;

        row.append(player, points);
        list.appendChild(row);
      }
      category.appendChild(list);
    }

    leaderboardList.appendChild(category);
  }
}

playAgainBtn.addEventListener("click", () => startActualGame(selectedGameId));
gameoverMenuBtn.addEventListener("click", showLauncher);

function showLauncher() {
  isGameActive = false;
  clearInterval(timerInterval);
  if (currentGame && currentGame.stop) currentGame.stop();
  currentGame = null;
  launcherOverlay.classList.remove("hidden");
  setupOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  gameHud.classList.add("hidden");
  menuBtn.classList.add("hidden");
  Object.keys(cardHoverTimers).forEach((k) => (cardHoverTimers[k] = 0));
}

menuBtn.addEventListener("click", showLauncher);

// 5. Aspect Ratio (16:10 & 4:3)
function setAspectRatio(ratio) {
  floorContainer.classList.remove("ratio-16-10", "ratio-4-3");
  if (ratio === "4:3") {
    floorContainer.classList.add("ratio-4-3");
    canvas.width = 1200;
    canvas.height = 900;
  } else {
    floorContainer.classList.add("ratio-16-10");
    canvas.width = 1440;
    canvas.height = 900;
  }
}

const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("ratio") === "4:3") ratioSelect.value = "4:3";
setAspectRatio(ratioSelect.value);
ratioSelect.addEventListener("change", (e) => setAspectRatio(e.target.value));

fullscreenBtn.addEventListener("click", () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen();
  else document.exitFullscreen();
});

// 6. LiDAR WebSocket Connection
function connectLidarBridge() {
  const wsUrl = backendUrl("/ws/lidar");
  wsUrl.protocol = wsUrl.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(wsUrl);
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.type === "lidar_frame") {
      lidarSimulated = Boolean(data.simulated);
      if (lidarSimulated) {
        lidarConnected = false;
        lidarPoints = [];
        lidarBlobs = [];
        lidarRawBlobs = [];
        lidarStatus.textContent = "LiDAR: Offline (Mouse/Touch Mode)";
        lidarStatus.classList.remove("connected");
        return;
      }

      lidarConnected = true;
      lidarStatus.textContent = "LiDAR: Connected";
      lidarStatus.classList.add("connected");
      lidarPoints = data.points || [];
      lidarBlobs = data.blobs || [];
      lidarRawBlobs = data.raw_blobs || [];
      if (data.background && Date.now() >= backgroundStatusMessageExpiry) {
        backgroundStatus.textContent = data.background.capturing
          ? `Capturing empty floor... ${data.background.frames_remaining} scans remaining.`
          : data.background.has_background
            ? "Empty-floor LiDAR baseline is saved."
            : "No empty-floor baseline saved.";
      }
      if (data.raw_sample) {
        latestRawSample = data.raw_sample;
        if (isCalibrating) {
          rawCoordsDisplay.textContent = lidarSimulated
            ? "Simulation positions cannot calibrate a physical floor."
            : lidarRawBlobs.length
              ? `Detected foot: X: ${latestRawSample.x_mm} mm, Y: ${latestRawSample.y_mm} mm`
              : "No foot detected. Step inside the LiDAR area.";
        }
      }
    }
  };
  ws.onclose = () => {
    lidarConnected = false;
    lidarSimulated = false;
    lidarPoints = [];
    lidarBlobs = [];
    lidarRawBlobs = [];
    lidarStatus.textContent = "LiDAR: Offline (Mouse/Touch Mode)";
    lidarStatus.classList.remove("connected");
    setTimeout(connectLidarBridge, 3000);
  };
  ws.onerror = () => ws.close();
}
lidarStatus.textContent = "LiDAR: Offline (Mouse/Touch Mode)";
lidarStatus.classList.remove("connected");
if (backendBaseUrl || !window.location.hostname.endsWith(".github.io")) {
  connectLidarBridge();
}

// 7. 4-Corner Calibration
function updateCalibrationUI() {
  for (let i = 0; i < 4; i++) {
    const el = document.getElementById(`corner-${i}`);
    el.classList.remove("active", "done");
    if (i < currentCornerStep) el.classList.add("done");
    if (i === currentCornerStep) el.classList.add("active");
  }
  calibInstruction.innerHTML = `Step on <strong>${CORNER_NAMES[currentCornerStep]}</strong> on the floor, then click Capture.`;
  captureCornerBtn.textContent = `Capture ${CORNER_NAMES[currentCornerStep]}`;
}

calibrateBtn.addEventListener("click", () => {
  isCalibrating = true;
  currentCornerStep = 0;
  capturedCorners = [];
  setupOverlay.classList.add("hidden");
  if (!lidarConnected) {
    backgroundStatus.textContent = "Connect the backend and LiDAR to capture an empty-floor baseline.";
  }
  calibOverlay.classList.remove("hidden");
  updateCalibrationUI();
});

captureBackgroundBtn.addEventListener("click", async () => {
  backgroundStatus.textContent = "Starting empty-floor capture...";
  try {
    const response = await fetch(backendUrl("/api/calibration/background"), {
      method: "POST"
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || `Background capture failed (${response.status})`);
    }
    backgroundStatus.textContent = "Capturing empty floor... keep the play area clear.";
  } catch (error) {
    console.error("Could not capture the empty-floor LiDAR baseline:", error);
    backgroundStatus.textContent = error.message;
    backgroundStatusMessageExpiry = Date.now() + 5000;
  }
});

cancelCalibBtn.addEventListener("click", () => {
  isCalibrating = false;
  calibOverlay.classList.add("hidden");
});

captureCornerBtn.addEventListener("click", async () => {
  if (!lidarConnected || lidarSimulated) {
    rawCoordsDisplay.textContent = lidarSimulated
      ? "Connect a physical LiDAR sensor to calibrate the floor."
      : "Connect the backend and LiDAR before capturing floor corners.";
    return;
  }
  const targets = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const [targetX, targetY] = targets[currentCornerStep];
  const candidates = lidarRawBlobs
    .filter((blob) => Number.isFinite(blob.x_mm) && Number.isFinite(blob.y_mm))
    .sort((a, b) => {
      const distance = (blob) => Number.isFinite(blob.x) && Number.isFinite(blob.y)
        ? Math.hypot(blob.x - targetX, blob.y - targetY)
        : Infinity;
      return distance(a) - distance(b);
    });
  if (candidates.length === 0) {
    rawCoordsDisplay.textContent = "No foot detected. Step on the marked corner and try again.";
    return;
  }
  const sampleX = candidates[0].x_mm;
  const sampleY = candidates[0].y_mm;
  capturedCorners.push([sampleX, sampleY]);
  currentCornerStep++;

  if (currentCornerStep < 4) {
    updateCalibrationUI();
  } else {
    try {
      const res = await fetch(backendUrl("/api/calibration"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ corners: capturedCorners })
      });
      if (!res.ok) throw new Error("Calibration request failed");
      alert("Floor Calibration Saved Successfully!");
    } catch (error) {
      console.error("Could not save floor calibration to the backend:", error);
      alert("Floor calibration requires a running backend.");
    }
    isCalibrating = false;
    calibOverlay.classList.add("hidden");
  }
});

// 8. Mouse & Multi-Touch Input
function updatePointerFromEvent(e) {
  const rect = floorContainer.getBoundingClientRect();
  const points = [];
  if (e.touches) {
    for (let i = 0; i < e.touches.length; i++) {
      points.push({
        x: (e.touches[i].clientX - rect.left) / rect.width,
        y: (e.touches[i].clientY - rect.top) / rect.height
      });
    }
  } else {
    points.push({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height
    });
  }
  pointerPoints = points;
}

floorContainer.addEventListener("mousemove", updatePointerFromEvent);
floorContainer.addEventListener("mousedown", (e) => {
  window.SFX.init();
  updatePointerFromEvent(e);
});
floorContainer.addEventListener("mouseleave", () => (pointerPoints = []));
function isLauncherTouch(event) {
  return !launcherOverlay.classList.contains("hidden") &&
    launcherOverlay.contains(event.target);
}

floorContainer.addEventListener("touchstart", (e) => {
  window.SFX.init();
  if (isLauncherTouch(e)) return;
  e.preventDefault();
  updatePointerFromEvent(e);
}, { passive: false });
floorContainer.addEventListener("touchmove", (e) => {
  if (isLauncherTouch(e)) return;
  e.preventDefault();
  updatePointerFromEvent(e);
}, { passive: false });
floorContainer.addEventListener("touchend", () => (pointerPoints = []));

// 9. Foot-dwell selection on Launcher Cards
function checkLauncherFootSelection(inputs) {
  const stageRect = floorContainer.getBoundingClientRect();
  const cards = document.querySelectorAll(".game-card");
  const feet = lidarConnected && !lidarSimulated ? inputs : [];

  cards.forEach((card) => {
    const id = card.dataset.gameId;
    const rect = card.getBoundingClientRect();
    const minX = (rect.left - stageRect.left) / stageRect.width;
    const maxX = (rect.right - stageRect.left) / stageRect.width;
    const minY = (rect.top - stageRect.top) / stageRect.height;
    const maxY = (rect.bottom - stageRect.top) / stageRect.height;

    const footInside = feet.some(
      (p) => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY
    );

    if (footInside) {
      card.classList.add("foot-hover");
      cardHoverTimers[id] = Math.min(100, cardHoverTimers[id] + 1.5);
      if (cardHoverTimers[id] >= 100) openPlayerSetup(id);
    } else {
      card.classList.remove("foot-hover");
      cardHoverTimers[id] = Math.max(0, cardHoverTimers[id] - 2);
    }

    const bar = document.getElementById(`prog-${id}`);
    if (bar) bar.style.width = `${cardHoverTimers[id]}%`;
  });
}

window.FLOOR_GAMES_UI = window.FLOOR_GAMES_UI || {};
window.FLOOR_GAMES_UI.drawDisplayText = (context, text, x, y, size, color, glow = false) => {
  const normalizedColor = color.length === 4
    ? `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`
    : color;
  const mixColor = amount => `#${[1, 3, 5].map(index => {
    const channel = parseInt(normalizedColor.slice(index, index + 2), 16);
    return Math.round(channel + (255 - channel) * amount).toString(16).padStart(2, "0");
  }).join("")}`;
  const shadeColor = amount => `#${[1, 3, 5].map(index => {
    const channel = parseInt(normalizedColor.slice(index, index + 2), 16);
    return Math.round(channel * (1 - amount)).toString(16).padStart(2, "0");
  }).join("")}`;
  context.save();
  context.font = `${size}px "Luckiest Guy", "Bangers", Impact, "Arial Black", sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.fillStyle = "#14042b";
  for (let depth = size * 0.09; depth > 0; depth -= 1.5) {
    context.fillText(text, x, y + depth);
  }
  context.shadowColor = normalizedColor;
  context.shadowBlur = glow ? size * 0.4 : 0;
  context.lineWidth = size * 0.2;
  context.strokeStyle = "#14042b";
  context.strokeText(text, x, y);
  context.shadowBlur = 0;
  const gradient = context.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
  gradient.addColorStop(0, mixColor(0.75));
  gradient.addColorStop(0.5, normalizedColor);
  gradient.addColorStop(1, shadeColor(0.35));
  context.fillStyle = gradient;
  context.fillText(text, x, y);
  context.restore();
};

function drawInteractiveGameBackground(gameId) {
  const palettes = {
    road_racing: ["#193b22", "#2f7040", "rgba(255, 190, 90, 0.26)", "#ffd08a"],
    whack_a_mole: ["#102b24", "#25472c", "rgba(74, 222, 128, 0.28)", "#86efac"],
    dragon_dash: ["#04101c", "#0b0a2e", "rgba(255, 145, 0, 0.3)", "#ffab40"],
    lava_bridge: ["#10090d", "#260a0b", "rgba(255, 87, 34, 0.3)", "#ffb347"],
    balloon_pop: ["#152f58", "#426e9c", "rgba(251, 191, 36, 0.3)", "#fde68a"],
    laser_dodge: ["#160d24", "#32152b", "rgba(248, 113, 113, 0.3)", "#fca5a5"],
    football_kick: ["#12412f", "#176444", "rgba(74, 222, 128, 0.3)", "#bbf7d0"],
    star_collector: ["#08091e", "#22123f", "rgba(192, 132, 252, 0.32)", "#e9d5ff"],
    tomato_cutter: ["#2a1309", "#5c2112", "rgba(251, 146, 60, 0.28)", "#fdba74"]
  };
  const palette = palettes[gameId] || palettes.road_racing;
  const time = performance.now() / 1000;
  const background = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  background.addColorStop(0, palette[0]);
  background.addColorStop(1, palette[1]);

  ctx.save();
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (gameId === "star_collector") {
    for (let i = 0; i < 56; i++) {
      const x = ((i * 73 + 19) % 997) / 997 * canvas.width;
      const y = ((i * 137 + 31) % 991) / 991 * canvas.height;
      ctx.globalAlpha = 0.25 + (Math.sin(time * 2 + i) + 1) * 0.2;
      ctx.fillStyle = gameId === "star_collector" ? "#e9d5ff" : "#c4b5fd";
      ctx.fillRect(x, y, i % 7 === 0 ? 3 : 2, i % 7 === 0 ? 3 : 2);
    }
    ctx.globalAlpha = 1;
  } else if (gameId === "whack_a_mole") {
    for (let y = 0; y < canvas.height; y += 42) {
      ctx.fillStyle = y % 84 === 0 ? "rgba(134, 239, 172, 0.045)" : "rgba(5, 20, 17, 0.06)";
      ctx.fillRect(0, y, canvas.width, 21);
    }
    ctx.strokeStyle = "rgba(187, 247, 208, 0.08)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 34; i++) {
      const x = (i * 97) % canvas.width;
      const y = (i * 173) % canvas.height;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 10, y - 18);
      ctx.stroke();
    }
  } else if (gameId === "balloon_pop") {
    for (let i = 0; i < 7; i++) {
      const x = ((i * 193 + time * (8 + i)) % (canvas.width + 220)) - 110;
      const y = 90 + (i * 127) % Math.max(1, canvas.height - 180);
      ctx.fillStyle = "rgba(219, 234, 254, 0.12)";
      ctx.beginPath();
      ctx.arc(x, y, 34, 0, Math.PI * 2);
      ctx.arc(x + 31, y - 13, 43, 0, Math.PI * 2);
      ctx.arc(x + 69, y, 32, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (gameId === "laser_dodge") {
    ctx.strokeStyle = "rgba(251, 113, 133, 0.09)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  } else if (gameId === "football_kick") {
    const grass = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grass.addColorStop(0, "#1e7a43");
    grass.addColorStop(0.45, "#249d54");
    grass.addColorStop(1, "#176839");
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const stripeWidth = canvas.width / 14;
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(150, 255, 175, 0.10)" : "rgba(5, 74, 34, 0.10)";
      ctx.fillRect(i * stripeWidth, 0, stripeWidth, canvas.height);
    }

    for (let i = 0; i < 480; i++) {
      const gx = (i * 97 + 43) % canvas.width;
      const gy = (i * 193 + 61) % canvas.height;
      ctx.globalAlpha = 0.10 + (i % 3) * 0.035;
      ctx.fillStyle = i % 2 ? "#b6f2a3" : "#063d20";
      ctx.fillRect(gx, gy, 2, 5 + (i % 5));
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.shadowColor = "rgba(0, 30, 12, 0.45)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.strokeStyle = "rgba(245, 255, 248, 0.92)";
    ctx.lineWidth = 5;
    ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
    ctx.restore();

    ctx.strokeStyle = "rgba(245, 255, 248, 0.86)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 28);
    ctx.lineTo(canvas.width / 2, canvas.height - 28);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 7, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fill();

    const boxW = canvas.width * 0.15;
    const boxH = canvas.height * 0.58;
    ctx.strokeRect(28, (canvas.height - boxH) / 2, boxW, boxH);
    ctx.strokeRect(canvas.width - 28 - boxW, (canvas.height - boxH) / 2, boxW, boxH);

    ctx.strokeStyle = "rgba(255,255,255,0.42)";
    ctx.lineWidth = 1.5;
    for (let x = 28; x < canvas.width - 28; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 28);
      ctx.lineTo(x, canvas.height - 28);
      ctx.stroke();
    }
    for (let y = 28; y < canvas.height - 28; y += 32) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(canvas.width - 28, y);
      ctx.stroke();
    }
  } else if (gameId === "tomato_cutter") {
    const plankHeight = canvas.height / 10;
    for (let row = 0; row < 10; row++) {
      const y = row * plankHeight;
      ctx.fillStyle = row % 2 === 0 ? "#c88a45" : "#bd8040";
      ctx.fillRect(0, y, canvas.width, plankHeight);

      ctx.strokeStyle = "rgba(92, 48, 20, 0.25)";
      ctx.lineWidth = 2;

      const offset = row % 2 === 0 ? 0 : canvas.width * 0.34;
      for (let seam = offset; seam < canvas.width; seam += canvas.width * 0.34) {
        ctx.beginPath();
        ctx.moveTo(seam, y);
        ctx.lineTo(seam, y + plankHeight);
        ctx.stroke();
      }

      for (let grain = 0; grain < 6; grain++) {
        const grainY = y + 9 + grain * (plankHeight - 18) / 5;
        const wave = ((row + grain) % 2 ? 1 : -1) * (2 + grain % 3);
        ctx.strokeStyle = grain % 2 === 0
          ? "rgba(91, 48, 22, 0.24)"
          : "rgba(255, 218, 160, 0.20)";
        ctx.lineWidth = grain % 3 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(0, grainY);
        ctx.bezierCurveTo(
          canvas.width * 0.28, grainY + wave,
          canvas.width * 0.68, grainY - wave,
          canvas.width, grainY + wave * 0.4
        );
        ctx.stroke();
      }

      if (row % 2 === 1) {
        const knotX = canvas.width * (0.18 + (row % 4) * 0.19);
        const knotY = y + plankHeight * 0.52;
        ctx.strokeStyle = "rgba(91, 48, 22, 0.28)";
        ctx.lineWidth = 1.5;
        for (let ring = 0; ring < 3; ring++) {
          ctx.beginPath();
          ctx.ellipse(knotX, knotY, 8 + ring * 5, 3 + ring * 2, -0.12, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  const effectPoints = pointerPoints.slice(0, 4);
  const lidarEffects = Math.min(8, lidarPoints.length);
  for (let i = 0; i < lidarEffects; i++) {
    const index = lidarEffects === 1 ? 0 : Math.floor(i * (lidarPoints.length - 1) / (lidarEffects - 1));
    effectPoints.push(lidarPoints[index]);
  }

  for (let i = 0; i < effectPoints.length; i++) {
    const point = effectPoints[i];
    const x = point.x * canvas.width;
    const y = point.y * canvas.height;
    const radius = Math.min(canvas.width, canvas.height) * 0.17;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, palette[2]);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = palette[3];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 18 + ((time * 34 + i * 11) % 42), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

// 10. Main Render Loop
function mainLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const activeInputs = [...(lidarConnected ? lidarBlobs : []), ...pointerPoints];

  if (isGameActive && currentGame && !isCalibrating) {
    if (currentGame.id !== "dragon_dash" && currentGame.id !== "road_racing") {
      drawInteractiveGameBackground(currentGame.id);
    }

    if (gameMode === "multi" && currentGame.id !== "road_racing") {
      ctx.save();
      ctx.setLineDash([16, 12]);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 0);
      ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.stroke();
      ctx.restore();
    }

    currentGame.update(
      ctx,
      canvas.width,
      canvas.height,
      activeInputs,
      handleScore,
      level,
      endGame,
      { lidarBlobs, pointerPoints }
    );
  } else if (!currentGame && !isCalibrating && setupOverlay.classList.contains("hidden")) {
    checkLauncherFootSelection(lidarBlobs);
  }

  for (const p of activeInputs) {
    const px = p.x * canvas.width;
    const py = p.y * canvas.height;
    const isP2 = gameMode === "multi" && p.x >= 0.5;

    ctx.beginPath();
    ctx.arc(px, py, 24, 0, Math.PI * 2);
    ctx.strokeStyle = isP2 ? "#f472b6" : "#38bdf8";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  requestAnimationFrame(mainLoop);
}

mainLoop();