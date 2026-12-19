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

function drawGrid() {
  context.fillStyle = "#091014";
  context.fillRect(0, 0, displayWidth, displayHeight);

  context.strokeStyle = "rgba(119, 216, 203, 0.055)";
  context.lineWidth = 1;

  const gridSize = Math.max(32, Math.round(displayWidth / 22));
  context.beginPath();
  for (let x = 0; x <= displayWidth; x += gridSize) {
    context.moveTo(x + 0.5, 0);
    context.lineTo(x + 0.5, displayHeight);
  }
  for (let y = 0; y <= displayHeight; y += gridSize) {
    context.moveTo(0, y + 0.5);
    context.lineTo(displayWidth, y + 0.5);
  }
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

function drawLabDetails() {
  context.fillStyle = "rgba(202, 216, 213, 0.28)";
  context.font = "10px monospace";
  context.fillText("TG-C// CORE TEST BED", 24, 30);
  context.fillText("CHAMBER 01", displayWidth - 100, displayHeight - 24);

  context.strokeStyle = "rgba(255, 177, 74, 0.12)";
  context.beginPath();
  context.moveTo(24, displayHeight - 52);
  context.lineTo(24 + displayWidth * 0.18, displayHeight - 52);
  context.stroke();
}

function update(deltaTime, elapsedTime) {
  const variation = Math.sin(elapsedTime * 0.0007) * 0.08;
  temperature.textContent = `${(21.6 + variation).toFixed(1)}°C`;
}

function render(elapsedTime) {
  clearCanvas();
  drawGrid();
  drawAmbientMachine(elapsedTime);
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
