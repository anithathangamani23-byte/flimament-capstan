"use strict";

const canvas = document.getElementById("gameCanvas");
const context = canvas.getContext("2d");
const loadingScreen = document.getElementById("loadingScreen");
const loadingBar = document.getElementById("loadingBar");
const loadingText = document.getElementById("loadingText");
const temperature = document.getElementById("temperature");

let displayWidth = 0;
let displayHeight = 0;
let pixelRatio = 1;
let lastTimestamp = 0;

function resizeCanvas() {
  if (!canvas) return;

  const bounds = canvas.getBoundingClientRect();
  const nextWidth = Math.max(1, Math.round(bounds.width));
  const nextHeight = Math.max(1, Math.round(bounds.height));
  const nextPixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  if (
    nextWidth === displayWidth
    && nextHeight === displayHeight
    && nextPixelRatio === pixelRatio
  ) return;

  displayWidth = nextWidth;
  displayHeight = nextHeight;
  pixelRatio = nextPixelRatio;
  canvas.width = Math.round(displayWidth * pixelRatio);
  canvas.height = Math.round(displayHeight * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function clearCanvas() {
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.restore();
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function drawLaboratoryBackground(time) {
  const background = context.createLinearGradient(0, 0, 0, displayHeight);
  background.addColorStop(0, "#101923");
  background.addColorStop(0.58, "#0b1319");
  background.addColorStop(1, "#06090d");
  context.fillStyle = background;
  context.fillRect(0, 0, displayWidth, displayHeight);

  const light = context.createRadialGradient(
    displayWidth * 0.5,
    displayHeight * 0.18,
    10,
    displayWidth * 0.5,
    displayHeight * 0.18,
    displayWidth * 0.48
  );
  light.addColorStop(0, "rgba(120, 188, 184, 0.16)");
  light.addColorStop(0.52, "rgba(62, 92, 99, 0.055)");
  light.addColorStop(1, "rgba(0, 0, 0, 0)");
  context.fillStyle = light;
  context.fillRect(0, 0, displayWidth, displayHeight);

  context.fillStyle = "rgba(3, 7, 10, 0.78)";
  context.fillRect(0, displayHeight * 0.12, displayWidth, 8);

  context.strokeStyle = "rgba(119, 216, 203, 0.055)";
  context.lineWidth = 1;
  const gridSize = Math.max(34, Math.round(displayWidth / 22));
  context.beginPath();
  for (let x = 0; x <= displayWidth; x += gridSize) {
    context.moveTo(x + 0.5, displayHeight * 0.12);
    context.lineTo(x + 0.5, displayHeight);
  }
  for (let y = displayHeight * 0.12; y <= displayHeight; y += gridSize) {
    context.moveTo(0, y + 0.5);
    context.lineTo(displayWidth, y + 0.5);
  }
  context.stroke();

  const dustPulse = 0.45 + Math.sin(time * 0.001) * 0.08;
  context.fillStyle = `rgba(170, 221, 215, ${dustPulse * 0.12})`;
  for (let index = 0; index < 18; index++) {
    const x = (index * 149 + 67) % displayWidth;
    const y = (index * 83 + 41) % (displayHeight * 0.72);
    context.fillRect(x, y, 1, 1);
  }
}

function drawPipes() {
  const pipeWidth = Math.max(12, Math.min(22, displayWidth * 0.018));

  context.lineCap = "square";
  context.lineWidth = pipeWidth + 5;
  context.strokeStyle = "#090d11";
  context.beginPath();
  context.moveTo(0, displayHeight * 0.24);
  context.lineTo(displayWidth * 0.18, displayHeight * 0.24);
  context.quadraticCurveTo(displayWidth * 0.23, displayHeight * 0.24, displayWidth * 0.23, displayHeight * 0.31);
  context.lineTo(displayWidth * 0.23, displayHeight * 0.57);
  context.stroke();

  context.lineWidth = pipeWidth;
  context.strokeStyle = "#3b4a50";
  context.beginPath();
  context.moveTo(0, displayHeight * 0.24);
  context.lineTo(displayWidth * 0.18, displayHeight * 0.24);
  context.quadraticCurveTo(displayWidth * 0.23, displayHeight * 0.24, displayWidth * 0.23, displayHeight * 0.31);
  context.lineTo(displayWidth * 0.23, displayHeight * 0.57);
  context.stroke();

  context.lineWidth = 2;
  context.strokeStyle = "rgba(154, 188, 188, 0.24)";
  context.beginPath();
  context.moveTo(pipeWidth * 0.18, displayHeight * 0.24 - pipeWidth * 0.28);
  context.lineTo(displayWidth * 0.18, displayHeight * 0.24 - pipeWidth * 0.28);
  context.stroke();

  context.lineWidth = pipeWidth;
  context.strokeStyle = "#334047";
  context.beginPath();
  context.moveTo(displayWidth * 0.72, 0);
  context.lineTo(displayWidth * 0.72, displayHeight * 0.32);
  context.quadraticCurveTo(displayWidth * 0.72, displayHeight * 0.38, displayWidth * 0.78, displayHeight * 0.38);
  context.lineTo(displayWidth, displayHeight * 0.38);
  context.stroke();
}

function drawAmbientMachine(time) {
  const pulse = (Math.sin(time * 0.002) + 1) * 0.5;
  const centerX = displayWidth * 0.5;
  const centerY = displayHeight * 0.52;
  const radius = Math.min(displayWidth, displayHeight) * 0.16;

  context.save();
  context.translate(centerX, centerY);

  context.strokeStyle = "rgba(255, 177, 74, 0.22)";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.stroke();

  context.rotate(time * 0.00008);
  context.setLineDash([12, 18]);
  context.strokeStyle = "rgba(119, 216, 203, 0.22)";
  context.beginPath();
  context.arc(0, 0, radius * 1.28, 0, Math.PI * 2);
  context.stroke();
  context.setLineDash([]);

  context.beginPath();
  context.moveTo(-radius * 1.8, 0);
  context.lineTo(radius * 1.8, 0);
  context.moveTo(0, -radius * 1.8);
  context.lineTo(0, radius * 1.8);
  context.strokeStyle = "rgba(119, 216, 203, 0.09)";
  context.stroke();

  const glow = context.createRadialGradient(0, 0, 0, 0, 0, radius * 0.55);
  glow.addColorStop(0, `rgba(255, 210, 132, ${0.45 + pulse * 0.18})`);
  glow.addColorStop(0.25, `rgba(255, 139, 42, ${0.25 + pulse * 0.12})`);
  glow.addColorStop(1, "rgba(255, 139, 42, 0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
  context.fill();

  context.restore();
}

function drawPlatforms() {
  const floorHeight = Math.max(52, displayHeight * 0.13);
  const floorY = displayHeight - floorHeight;

  context.fillStyle = "#263238";
  context.fillRect(0, floorY, displayWidth, floorHeight);
  context.fillStyle = "#12191e";
  context.fillRect(0, floorY, displayWidth, 9);
  context.fillStyle = "rgba(255, 177, 74, 0.34)";
  context.fillRect(0, floorY + 7, displayWidth, 2);

  context.strokeStyle = "rgba(180, 202, 201, 0.16)";
  context.lineWidth = 1;
  for (let x = 0; x < displayWidth; x += 52) {
    context.beginPath();
    context.moveTo(x + 0.5, floorY + 10);
    context.lineTo(x + 0.5, displayHeight);
    context.stroke();
  }

  const platformWidth = Math.max(120, displayWidth * 0.19);
  const platforms = [
    { x: displayWidth * 0.08, y: displayHeight * 0.68, width: platformWidth },
    { x: displayWidth * 0.66, y: displayHeight * 0.62, width: platformWidth * 0.82 }
  ];

  platforms.forEach((platform) => {
    context.fillStyle = "#1b252b";
    context.fillRect(platform.x, platform.y, platform.width, 14);
    context.fillStyle = "#526067";
    context.fillRect(platform.x, platform.y, platform.width, 5);
    context.fillStyle = "rgba(255, 177, 74, 0.32)";
    context.fillRect(platform.x + 8, platform.y + 4, platform.width - 16, 2);

    context.fillStyle = "#10171b";
    context.fillRect(platform.x + 12, platform.y + 14, 8, 24);
    context.fillRect(platform.x + platform.width - 20, platform.y + 14, 8, 24);
  });
}

function drawTungstenMachinery(time) {
  const pulse = 0.68 + Math.sin(time * 0.004) * 0.22;
  const machines = [
    { x: displayWidth * 0.16, y: displayHeight * 0.38, scale: 0.9 },
    { x: displayWidth * 0.84, y: displayHeight * 0.27, scale: 0.72 }
  ];

  machines.forEach((machine) => {
    context.save();
    context.translate(machine.x, machine.y);
    context.scale(machine.scale, machine.scale);

    context.fillStyle = "#202a30";
    context.fillRect(-34, -10, 68, 78);
    context.fillStyle = "#59676b";
    context.fillRect(-38, -14, 76, 8);
    context.fillRect(-38, 64, 76, 8);

    context.fillStyle = "rgba(89, 110, 113, 0.85)";
    context.beginPath();
    context.moveTo(-21, -10);
    context.lineTo(21, -10);
    context.lineTo(26, -34);
    context.lineTo(-26, -34);
    context.closePath();
    context.fill();

    context.strokeStyle = `rgba(255, 177, 74, ${pulse})`;
    context.lineWidth = 3;
    context.shadowColor = "#ff9d2e";
    context.shadowBlur = 12;
    context.beginPath();
    context.moveTo(-12, 0);
    context.lineTo(-12, 35);
    context.quadraticCurveTo(0, 51, 12, 35);
    context.lineTo(12, 0);
    context.stroke();
    context.shadowBlur = 0;

    context.fillStyle = "#77d8cb";
    context.fillRect(-42, 18, 5, 5);
    context.restore();
  });
}

function drawAtmosphericLighting(time) {
  context.save();
  context.globalCompositeOperation = "screen";

  const flicker = 0.72 + Math.sin(time * 0.006) * 0.08;
  const beacon = context.createRadialGradient(
    displayWidth * 0.5,
    displayHeight * 0.12,
    2,
    displayWidth * 0.5,
    displayHeight * 0.12,
    displayWidth * 0.32
  );
  beacon.addColorStop(0, `rgba(255, 194, 104, ${0.15 * flicker})`);
  beacon.addColorStop(0.28, `rgba(255, 157, 46, ${0.07 * flicker})`);
  beacon.addColorStop(1, "rgba(255, 157, 46, 0)");
  context.fillStyle = beacon;
  context.fillRect(0, 0, displayWidth, displayHeight * 0.55);

  const haze = context.createLinearGradient(0, displayHeight * 0.4, 0, displayHeight);
  haze.addColorStop(0, "rgba(90, 150, 148, 0)");
  haze.addColorStop(1, "rgba(90, 150, 148, 0.028)");
  context.fillStyle = haze;
  context.fillRect(0, displayHeight * 0.4, displayWidth, displayHeight * 0.6);
  context.restore();
}

function drawLabDetails() {
  context.fillStyle = "rgba(202, 216, 213, 0.28)";
  context.font = "10px monospace";
  context.fillText("TG-C// VACUUM LABORATORY", 24, displayHeight * 0.10 + 16);
  context.fillText("CHAMBER 01", displayWidth - 100, displayHeight - 24);
}

function update(deltaTime, elapsedTime) {
  const variation = Math.sin(elapsedTime * 0.0007) * 0.08;
  temperature.textContent = `${(21.6 + variation).toFixed(1)}°C`;
}

function render(elapsedTime) {
  clearCanvas();
  drawLaboratoryBackground(elapsedTime);
  drawPipes();
  drawPlatforms();
  drawTungstenMachinery(elapsedTime);
  drawAtmosphericLighting(elapsedTime);
  drawLabDetails();
}

function gameLoop(timestamp) {
  if (!lastTimestamp) lastTimestamp = timestamp;
  const deltaTime = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
  lastTimestamp = timestamp;

  update(deltaTime, timestamp);
  render(timestamp);
  window.requestAnimationFrame(gameLoop);
}

function completeLoading() {
  const stages = [
    [35, "PURGING CHAMBER"],
    [72, "IGNITING FILAMENTS"],
    [100, "SYSTEM READY"]
  ];

  stages.forEach(([progress, label], index) => {
    window.setTimeout(() => {
      loadingBar.style.width = `${progress}%`;
      loadingText.textContent = label;

      if (progress === 100) {
        window.setTimeout(() => loadingScreen.classList.add("is-hidden"), 450);
      }
    }, 350 + index * 550);
  });
}

function initializeGame() {
  if (!canvas || !context) {
    console.error("Unable to initialize the HTML5 Canvas.");
    return;
  }

  resizeCanvas();
  completeLoading();
  window.addEventListener("resize", resizeCanvas);

  if ("ResizeObserver" in window) {
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);
  }

  window.requestAnimationFrame(gameLoop);
}

initializeGame();
