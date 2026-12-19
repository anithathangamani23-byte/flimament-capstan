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

const capstan = {
  rotation: 0,
  rotationVelocity: 0,
  interactionRange: 105,
  active: false,
  engaged: false,
  ratchetActive: false,
  ratchetPulse: 0,
  chainLength: 260,
  chainMinLength: 110,
  chainMaxLength: 360,
  tension: 0.35,
  tensionMax: 1
};

const barge = {
  x: 0,
  y: 0,
  width: 150,
  height: 56,
  weight: 18,
  velocity: 0,
  currentResistance: 0.35,
  startX: 0,
  progress: 0,
  initialized: false,
  destinationX: 0
};

const currentSystem = {
  difficulty: 1,
  baseStrength: 0.32,
  strength: 0,
  phase: 0,
  direction: 1,
  force: 0
};

const barrierTypes = {
  red: { color: "#ff5b67", glow: "rgba(255, 91, 103, 0.58)", label: "RED" },
  amber: { color: "#ffb14a", glow: "rgba(255, 177, 74, 0.58)", label: "AMBER" },
  cyan: { color: "#77d8cb", glow: "rgba(119, 216, 203, 0.58)", label: "CYAN" }
};

function createBarrier(type, xRatio, yRatio, width, height, id) {
  const typeData = barrierTypes[type];
  return {
    id,
    type,
    x: displayWidth * xRatio,
    y: displayHeight * yRatio,
    width,
    height,
    active: true,
    collisionFlash: 0,
    color: typeData.color,
    glow: typeData.glow,
    label: typeData.label
  };
}

let barriers = [];
let anodes = [];

function createAnode(xRatio, yRatio, width, height, id) {
  return {
    id,
    x: displayWidth * xRatio,
    y: displayHeight * yRatio,
    width,
    height,
    temperature: 32,
    activeTemperature: 92,
    warningThreshold: 68,
    overheatThreshold: 88,
    state: "normal",
    overheatTimer: 0,
    active: false,
    collisionFlash: 0
  };
}

const phaseProfiles = {
  1: { red: 8, amber: 6, cyan: 7, warning: 2 },
  2: { red: 6, amber: 5, cyan: 5, warning: 1.5 }
};

const barrierRules = {
  1: { playerCollision: true, bargeCollision: true, safeMatchingType: true },
  2: { playerCollision: true, bargeCollision: true, safeMatchingType: true }
};

const barrierPhases = {
  level: 1,
  names: ["red", "amber", "cyan"],
  index: 0,
  elapsed: 0,
  warningDuration: 2
};

const anodeHazards = {
  level: 1,
  profiles: {
    1: { heatingRate: 11, coolingRate: 5.5, warningLead: 18, overheatDuration: 4 },
    2: { heatingRate: 15, coolingRate: 4.5, warningLead: 12, overheatDuration: 3 }
  }
};

const hauling = {
  pullForce: 180,
  minimumForce: 12,
  mechanicalEfficiency: 0.72,
  dragCoefficient: 0.18,
  maxSpeed: 18
};

const player = {
  x: 0,
  y: 0,
  width: 30,
  height: 58,
  speed: 220,
  velocityX: 0,
  velocityY: 0,
  facing: 1,
  state: "idle",
  grounded: true,
  initialized: false
};

const physicsRatchetAcceleration = 18;

const physics = {
  gravity: 1050,
  jumpStrength: 430,
  groundAcceleration: 1500,
  airAcceleration: 800,
  groundDeceleration: 1900,
  airDeceleration: 450
};

const keys = new Set();
let jumpQueued = false;

function getFloorY() {
  return displayHeight - Math.max(52, displayHeight * 0.13);
}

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

  if (!player.initialized) {
    player.width = Math.max(26, Math.min(34, displayWidth * 0.03));
    player.height = player.width * 1.93;
    player.x = displayWidth * 0.5 - player.width * 0.5;
    player.y = getFloorY() - player.height;
    player.initialized = true;
  } else {
    player.y = Math.min(player.y, getFloorY() - player.height);
  }

  player.x = Math.max(0, Math.min(displayWidth - player.width, player.x));

  barge.width = Math.max(120, Math.min(170, displayWidth * 0.19));
  barge.height = barge.width * 0.38;
  barge.destinationX = displayWidth * 0.65;
  if (!barge.initialized) {
    barge.x = displayWidth - barge.width - 18;
    barge.startX = barge.x;
    barge.initialized = true;
  }
  barge.x = Math.max(barge.destinationX - barge.width * 0.5, Math.min(displayWidth - barge.width - 12, barge.x));
  barge.startX = Math.max(barge.startX, barge.destinationX - barge.width * 0.5);
  barge.y = getFloorY() - barge.height - 4;

  barriers = [
    createBarrier("red", 0.38, 0.43, 12, Math.max(96, displayHeight * 0.28), "red-lab"),
    createBarrier("amber", 0.52, 0.36, 12, Math.max(112, displayHeight * 0.34), "amber-lab"),
    createBarrier("cyan", 0.72, 0.48, 12, Math.max(82, displayHeight * 0.22), "cyan-lab")
  ];
  anodes = [
    createAnode(0.28, 0.61, 34, 58, "anode-a"),
    createAnode(0.82, 0.56, 38, 66, "anode-b")
  ];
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

function getPlatforms() {
  const platformWidth = Math.max(120, displayWidth * 0.19);
  return [
    createPlatform(displayWidth * 0.08, displayHeight * 0.68, platformWidth, 14, "left-stage"),
    createPlatform(displayWidth * 0.66, displayHeight * 0.62, platformWidth * 0.82, 14, "right-stage")
  ];
}

function createPlatform(x, y, width, height, id) {
  return {
    id,
    x,
    y,
    width,
    height,
    left: x,
    right: x + width,
    top: y,
    bottom: y + height
  };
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

  const platforms = getPlatforms();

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

function getCapstan() {
  const width = Math.max(74, Math.min(112, displayWidth * 0.095));
  return {
    x: displayWidth * 0.5,
    y: getFloorY() - Math.max(68, width * 0.78),
    width,
    height: width * 0.78,
    drumRadius: width * 0.22
  };
}

function isPlayerInCapstanRange() {
  const mechanism = getCapstan();
  const playerCenterX = player.x + player.width * 0.5;
  const playerCenterY = player.y + player.height * 0.5;
  const distance = Math.hypot(playerCenterX - mechanism.x, playerCenterY - mechanism.y);
  return distance <= capstan.interactionRange;
}

function drawAnchorChain(mechanism) {
  const chainStartX = mechanism.x + mechanism.width * 0.5;
  const chainStartY = mechanism.y + mechanism.height * 0.05;
  const chainEndX = barge.x;
  const chainEndY = barge.y + barge.height * 0.42;

  context.save();
  context.lineWidth = 3;
  context.strokeStyle = "#26343a";
  context.beginPath();
  context.moveTo(chainStartX, chainStartY);
  context.lineTo(chainEndX - 18, chainStartY);
  context.quadraticCurveTo(chainEndX - 4, chainStartY, chainEndX - 4, chainStartY + 28);
  context.lineTo(chainEndX - 4, chainEndY);
  context.stroke();

  const availableLength = Math.max(1, chainEndX - chainStartX);
  const linkCount = Math.max(5, Math.floor(availableLength / 18));
  context.strokeStyle = "#758183";
  context.lineWidth = 2;
  for (let index = 0; index < linkCount; index++) {
    const progress = index / Math.max(1, linkCount - 1);
    const x = chainStartX + (chainEndX - chainStartX - 18) * progress;
    const y = chainStartY + 2;
    context.save();
    context.translate(x, y);
    context.rotate(Math.PI * 0.5);
    context.beginPath();
    context.ellipse(0, 0, 5, 8, 0, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  context.fillStyle = "#39474c";
  context.fillRect(chainEndX - 12, chainEndY - 4, 16, 14);
  context.restore();
}

function drawBarge(time) {
  const bob = Math.sin(time * 0.0014) * 1.2;
  context.save();
  context.translate(barge.x, barge.y + bob);

  context.fillStyle = "#11171b";
  context.beginPath();
  context.moveTo(0, barge.height * 0.18);
  context.lineTo(barge.width, barge.height * 0.18);
  context.lineTo(barge.width * 0.88, barge.height);
  context.lineTo(barge.width * 0.12, barge.height);
  context.closePath();
  context.fill();

  context.fillStyle = "#39474c";
  context.fillRect(barge.width * 0.06, barge.height * 0.08, barge.width * 0.88, barge.height * 0.22);
  context.fillStyle = "#263238";
  context.fillRect(barge.width * 0.18, -barge.height * 0.18, barge.width * 0.22, barge.height * 0.26);
  context.fillRect(barge.width * 0.58, -barge.height * 0.12, barge.width * 0.14, barge.height * 0.20);

  context.fillStyle = "rgba(255, 177, 74, 0.48)";
  context.fillRect(barge.width * 0.08, barge.height * 0.28, barge.width * 0.84, 3);
  context.strokeStyle = "#718087";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(barge.width * 0.1, barge.height * 0.48);
  context.lineTo(barge.width * 0.9, barge.height * 0.48);
  context.stroke();
  context.restore();
}

function drawDestination() {
  context.save();
  context.setLineDash([7, 8]);
  context.strokeStyle = "rgba(119, 216, 203, 0.38)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(barge.destinationX, getFloorY() - barge.height - 14);
  context.lineTo(barge.destinationX, getFloorY() + 4);
  context.stroke();
  context.setLineDash([]);
  context.fillStyle = "rgba(119, 216, 203, 0.55)";
  context.font = "9px monospace";
  context.fillText("HAUL DESTINATION", barge.destinationX - 52, getFloorY() - barge.height - 20);
  context.restore();
}

function drawCapstan(time) {
  const mechanism = getCapstan();
  const inRange = isPlayerInCapstanRange();
  const pulse = 0.72 + Math.sin(time * 0.005) * 0.18;

  context.save();
  context.translate(mechanism.x, mechanism.y);

  if (inRange) {
    context.setLineDash([5, 7]);
    context.strokeStyle = "rgba(119, 216, 203, 0.5)";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(0, 0, capstan.interactionRange, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
  }

  context.fillStyle = "#11181d";
  context.fillRect(-mechanism.width * 0.5 - 10, mechanism.height * 0.18, 10, mechanism.height * 0.82);
  context.fillRect(mechanism.width * 0.5, mechanism.height * 0.18, 10, mechanism.height * 0.82);
  context.fillStyle = "#455158";
  context.fillRect(-mechanism.width * 0.5 - 14, mechanism.height * 0.14, mechanism.width + 28, 12);

  context.fillStyle = "#1a2328";
  context.fillRect(-mechanism.width * 0.43, -mechanism.height * 0.32, mechanism.width * 0.86, mechanism.height * 0.62);
  context.strokeStyle = "#68777c";
  context.lineWidth = 3;
  context.strokeRect(-mechanism.width * 0.43, -mechanism.height * 0.32, mechanism.width * 0.86, mechanism.height * 0.62);

  context.save();
  context.rotate(capstan.rotation);
  context.fillStyle = "#2c393f";
  context.beginPath();
  context.ellipse(0, 0, mechanism.drumRadius, mechanism.drumRadius * 0.72, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#78878b";
  context.lineWidth = 2;
  context.beginPath();
  for (let spoke = 0; spoke < 8; spoke++) {
    const angle = spoke * Math.PI / 4;
    context.moveTo(Math.cos(angle) * mechanism.drumRadius * 0.18, Math.sin(angle) * mechanism.drumRadius * 0.18);
    context.lineTo(Math.cos(angle) * mechanism.drumRadius * 0.82, Math.sin(angle) * mechanism.drumRadius * 0.82);
  }
  context.stroke();
  context.restore();

  context.shadowColor = "#ff9d2e";
  context.shadowBlur = 16 * pulse;
  context.strokeStyle = `rgba(255, 177, 74, ${0.75 + pulse * 0.2})`;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(-mechanism.drumRadius * 0.55, -mechanism.drumRadius * 0.85);
  context.quadraticCurveTo(0, -mechanism.drumRadius * 1.45, mechanism.drumRadius * 0.55, -mechanism.drumRadius * 0.85);
  context.stroke();
  context.shadowBlur = 0;

  context.fillStyle = inRange ? "#77d8cb" : "#5f6d70";
  context.fillRect(mechanism.width * 0.31, -mechanism.height * 0.18, 7, 7);

  if (capstan.ratchetPulse > 0) {
    context.strokeStyle = `rgba(255, 177, 74, ${capstan.ratchetPulse})`;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(mechanism.width * 0.48, -mechanism.height * 0.34);
    context.lineTo(mechanism.width * 0.62, -mechanism.height * 0.48);
    context.stroke();
  }

  context.restore();
  drawAnchorChain(mechanism);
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

function updateCurrent(deltaTime, elapsedTime) {
  currentSystem.phase += deltaTime * (0.32 + currentSystem.difficulty * 0.08);
  const slowWave = Math.sin(currentSystem.phase);
  const crossWave = Math.sin(currentSystem.phase * 0.43 + 1.7);
  const normalizedStrength = 0.5 + 0.5 * (slowWave * 0.72 + crossWave * 0.28);
  currentSystem.strength = Math.max(0, Math.min(1, normalizedStrength * currentSystem.difficulty));
  currentSystem.force = currentSystem.strength * (18 + 22 * currentSystem.difficulty);
}

function drawCurrentEffects(time) {
  context.save();
  context.globalAlpha = 0.18 + currentSystem.strength * 0.32;
  context.strokeStyle = "#77d8cb";
  context.lineWidth = 1;
  const offset = (time * (0.025 + currentSystem.strength * 0.035)) % 54;

  for (let y = displayHeight * 0.24; y < getFloorY() - 25; y += 38) {
    context.beginPath();
    for (let x = -60 + offset; x < displayWidth + 60; x += 54) {
      context.moveTo(x, y);
      context.quadraticCurveTo(x + 18, y - 8 - currentSystem.strength * 5, x + 36, y);
    }
    context.stroke();
  }
  context.restore();
}

function drawBarriers(time) {
  barriers.forEach((barrier, index) => {
    if (!barrier.active) return;
    const pulse = 0.68 + Math.sin(time * 0.004 + index * 1.7) * 0.22;

    context.save();
    context.shadowColor = barrier.glow;
    context.shadowBlur = 18 * pulse;
    context.fillStyle = barrier.glow;
    context.fillRect(barrier.x - 3, barrier.y, barrier.width + 6, barrier.height);

    context.shadowBlur = 8;
    context.fillStyle = barrier.color;
    context.fillRect(barrier.x, barrier.y, barrier.width, barrier.height);
    context.shadowBlur = 0;

    context.strokeStyle = barrier.color;
    context.globalAlpha = 0.45;
    context.lineWidth = 1;
    for (let segment = barrier.y + 8; segment < barrier.y + barrier.height; segment += 18) {
      const offset = ((time * 0.03 + index * 11) % 18);
      context.beginPath();
      context.moveTo(barrier.x - 7, segment + offset * 0.25);
      context.lineTo(barrier.x + barrier.width + 7, segment - offset * 0.25);
      context.stroke();
    }

    context.globalAlpha = 1;
    context.fillStyle = barrier.color;
    context.font = "700 8px monospace";
    context.textAlign = "center";
    context.fillText(barrier.label, barrier.x + barrier.width * 0.5, barrier.y - 9);
    context.textAlign = "left";

    if (barrier.collisionFlash > 0) {
      context.strokeStyle = "#ffffff";
      context.lineWidth = 3;
      context.strokeRect(barrier.x - 5, barrier.y - 5, barrier.width + 10, barrier.height + 10);
      barrier.collisionFlash -= 0.016;
    }
    context.restore();
  });
}

function updateAnodes(deltaTime) {
  const profile = anodeHazards.profiles[anodeHazards.level] || anodeHazards.profiles[1];
  anodes.forEach((anode, index) => {
    anode.active = capstan.ratchetActive || (capstan.active && capstan.engaged);

    if (anode.active) {
      anode.temperature += profile.heatingRate * deltaTime + index * deltaTime * 0.25;
    } else {
      anode.temperature -= profile.coolingRate * deltaTime;
    }
    anode.temperature = Math.max(32, Math.min(100, anode.temperature));

    if (anode.temperature >= anode.overheatThreshold) {
      anode.state = "overheat";
      anode.overheatTimer += deltaTime;
    } else if (anode.temperature >= anode.warningThreshold) {
      anode.state = "warning";
      anode.overheatTimer = 0;
    } else {
      anode.state = "normal";
      anode.overheatTimer = 0;
    }

    if (anode.state === "overheat" && anode.overheatTimer >= profile.overheatDuration && !anode.active) {
      anode.state = "cooldown";
    }
    if (anode.state === "cooldown" && anode.temperature <= anode.warningThreshold) {
      anode.state = "normal";
    }
    if (anode.collisionFlash > 0) anode.collisionFlash -= deltaTime;
  });
}

function resolveAnodeCollisions() {
  anodes.forEach((anode) => {
    const playerRight = player.x + player.width;
    const playerBottom = player.y + player.height;
    const overlapsX = playerRight > anode.x && player.x < anode.x + anode.width;
    const overlapsY = playerBottom > anode.y && player.y < anode.y + anode.height;
    if (!overlapsX || !overlapsY) return;

    const playerCenter = player.x + player.width * 0.5;
    const anodeCenter = anode.x + anode.width * 0.5;
    player.x = playerCenter < anodeCenter ? anode.x - player.width : anode.x + anode.width;
    player.velocityX = 0;
    anode.collisionFlash = 0.28;
  });
}

function drawAnodes(time) {
  anodes.forEach((anode, index) => {
    const heat = Math.max(0, Math.min(1, (anode.temperature - 32) / 70));
    const pulse = 0.68 + Math.sin(time * (anode.active ? 0.009 : 0.003) + index) * 0.22;

    context.save();
    context.translate(anode.x + anode.width * 0.5, anode.y);
    const danger = anode.state === "warning" || anode.state === "overheat";
    context.shadowColor = anode.state === "overheat"
      ? `rgba(255, 58, 58, ${0.55 + pulse * 0.35})`
      : anode.active ? `rgba(255, 132, 74, ${0.35 + heat * 0.5})` : "rgba(119, 216, 203, 0.18)";
    context.shadowBlur = danger ? 22 * pulse : anode.active ? 18 * pulse : 6;

    context.fillStyle = anode.state === "overheat"
      ? `rgba(255, 58, 58, ${0.18 + pulse * 0.18})`
      : anode.active
      ? `rgba(255, 177, 74, ${0.12 + heat * 0.12})`
      : "rgba(119, 216, 203, 0.08)";
    context.strokeStyle = anode.active ? "rgba(255, 177, 74, 0.72)" : "rgba(194, 224, 219, 0.42)";
    context.lineWidth = 2;

    context.beginPath();
    context.moveTo(-anode.width * 0.38, anode.height);
    context.lineTo(-anode.width * 0.38, anode.height * 0.22);
    context.quadraticCurveTo(0, -anode.height * 0.08, anode.width * 0.38, anode.height * 0.22);
    context.lineTo(anode.width * 0.38, anode.height);
    context.closePath();
    context.fill();
    context.stroke();

    context.shadowBlur = anode.active ? 14 : 4;
    context.fillStyle = anode.active ? "#ffd36f" : "#77d8cb";
    context.beginPath();
    context.arc(0, anode.height * 0.52, 3 + heat * 3, 0, Math.PI * 2);
    context.fill();

    context.shadowBlur = 0;
    context.fillStyle = anode.active ? "rgba(255, 177, 74, 0.8)" : "rgba(202, 216, 213, 0.45)";
    context.font = "700 7px monospace";
    context.textAlign = "center";
    context.fillText(`${Math.round(anode.temperature)}C ${anode.state.toUpperCase()}`, 0, anode.height + 13);

    if (anode.collisionFlash > 0) {
      context.strokeStyle = "#ffffff";
      context.lineWidth = 2;
      context.strokeRect(-anode.width * 0.5 - 4, -4, anode.width + 8, anode.height + 8);
    }
    context.restore();
  });
}

function resolveBarrierCollisions() {
  const rules = barrierRules[barrierPhases.level] || barrierRules[1];
  if (!rules.playerCollision) return;
  barriers.forEach((barrier) => {
    if (!barrier.active) return;
    const playerRight = player.x + player.width;
    const playerBottom = player.y + player.height;
    const overlapsX = playerRight > barrier.x && player.x < barrier.x + barrier.width;
    const overlapsY = playerBottom > barrier.y && player.y < barrier.y + barrier.height;
    if (!overlapsX || !overlapsY) return;

    const playerCenter = player.x + player.width * 0.5;
    const barrierCenter = barrier.x + barrier.width * 0.5;
    if (playerCenter < barrierCenter) {
      player.x = barrier.x - player.width;
    } else {
      player.x = barrier.x + barrier.width;
    }
    player.velocityX = 0;
    barrier.collisionFlash = 0.3;
  });
}

function resolveBargeBarrierCollisions() {
  const rules = barrierRules[barrierPhases.level] || barrierRules[1];
  if (!rules.bargeCollision) return;
  barriers.forEach((barrier) => {
    if (!barrier.active) return;
    const bargeLeft = barge.x;
    const bargeRight = barge.x + barge.width;
    const verticalOverlap = barge.y + barge.height > barrier.y
      && barge.y < barrier.y + barrier.height;
    const horizontalOverlap = bargeRight > barrier.x && bargeLeft < barrier.x + barrier.width;
    if (!verticalOverlap || !horizontalOverlap) return;

    if (barge.velocity < 0) {
      barge.x = barrier.x + barrier.width;
      barge.velocity = 0;
      barrier.collisionFlash = 0.3;
    }
  });
}

function updateBarrierPhases(deltaTime) {
  const profile = phaseProfiles[barrierPhases.level] || phaseProfiles[1];
  barrierPhases.warningDuration = profile.warning;
  const currentName = barrierPhases.names[barrierPhases.index];
  barrierPhases.elapsed += deltaTime;

  if (barrierPhases.elapsed >= profile[currentName]) {
    barrierPhases.elapsed = 0;
    barrierPhases.index = (barrierPhases.index + 1) % barrierPhases.names.length;
  }

  const activeName = barrierPhases.names[barrierPhases.index];
  barriers.forEach((barrier) => {
    barrier.active = barrierRules[barrierPhases.level].safeMatchingType
      ? barrier.type !== activeName
      : barrier.type === activeName;
  });
}

function drawBarrierPhaseHud() {
  const profile = phaseProfiles[barrierPhases.level] || phaseProfiles[1];
  const currentName = barrierPhases.names[barrierPhases.index];
  const nextName = barrierPhases.names[(barrierPhases.index + 1) % barrierPhases.names.length];
  const duration = profile[currentName];
  const remaining = Math.max(0, duration - barrierPhases.elapsed);
  const warning = remaining <= barrierPhases.warningDuration;

  const x = displayWidth * 0.5 - 90;
  const y = 78;
  context.fillStyle = warning ? "rgba(255, 177, 74, 0.18)" : "rgba(7, 12, 15, 0.86)";
  context.fillRect(x, y, 180, 38);
  context.strokeStyle = barrierTypes[currentName].color;
  context.strokeRect(x, y, 180, 38);
  context.fillStyle = barrierTypes[currentName].color;
  context.font = "700 11px monospace";
  context.textAlign = "center";
  context.fillText(warning ? `WARNING // ${nextName.toUpperCase()} NEXT` : `${currentName.toUpperCase()} PHASE`, displayWidth * 0.5, y + 15);
  context.fillStyle = "#d9e2e3";
  context.font = "9px monospace";
  context.fillText(`LVL ${barrierPhases.level}  //  ${remaining.toFixed(1)}s`, displayWidth * 0.5, y + 29);
  context.textAlign = "left";
}

function drawHaulProgressHud() {
  const routeDistance = Math.max(1, barge.startX - (barge.destinationX - barge.width * 0.5));
  barge.progress = Math.max(0, Math.min(1, (barge.startX - barge.x) / routeDistance));

  const width = 190;
  const x = 18;
  const y = displayHeight - 42;
  context.fillStyle = "rgba(7, 12, 15, 0.86)";
  context.fillRect(x, y, width, 28);
  context.strokeStyle = "rgba(119, 216, 203, 0.55)";
  context.strokeRect(x, y, width, 28);
  context.fillStyle = "#d9e2e3";
  context.font = "700 8px monospace";
  context.fillText(`BARGE HAUL ${Math.round(barge.progress * 100)}%`, x + 8, y + 10);
  context.fillStyle = "#26343a";
  context.fillRect(x + 8, y + 15, width - 16, 5);
  context.fillStyle = "#ffb14a";
  context.fillRect(x + 8, y + 15, (width - 16) * barge.progress, 5);

  const currentLabel = currentSystem.strength < 0.34 ? "LOW" : currentSystem.strength < 0.67 ? "MODERATE" : "STRONG";
  context.fillStyle = "#77d8cb";
  context.font = "700 8px monospace";
  context.fillText(`CURRENT ${currentLabel} ${Math.round(currentSystem.strength * 100)}%`, x, y - 7);
}

function drawCapstanInteractionHud() {
  const nearby = capstan.active;
  const engaged = nearby && capstan.engaged;

  if (engaged) {
    context.fillStyle = "rgba(7, 12, 15, 0.82)";
    context.fillRect(displayWidth * 0.5 - 145, 18, 290, 52);
    context.strokeStyle = "#77d8cb";
    context.strokeRect(displayWidth * 0.5 - 145, 18, 290, 52);
    context.fillStyle = "#77d8cb";
    context.font = "700 11px monospace";
    context.textAlign = "center";
    context.fillText(capstan.ratchetActive ? "RATCHET ENGAGED" : "CAPSTAN ACTIVATED", displayWidth * 0.5, 39);
    context.fillStyle = "#d9e2e3";
    context.font = "9px monospace";
    context.fillText("HOLD E  RATCHET   |   RELEASE E  STOP", displayWidth * 0.5, 57);
    context.textAlign = "left";
    return;
  }

  if (nearby) {
    context.fillStyle = "rgba(7, 12, 15, 0.88)";
    context.fillRect(displayWidth * 0.5 - 82, displayHeight * 0.18, 164, 34);
    context.strokeStyle = "#ffb14a";
    context.strokeRect(displayWidth * 0.5 - 82, displayHeight * 0.18, 164, 34);
    context.fillStyle = "#ffe1a3";
    context.font = "700 10px monospace";
    context.textAlign = "center";
    context.fillText("[ E ] ACTIVATE CAPSTAN", displayWidth * 0.5, displayHeight * 0.18 + 21);
    context.textAlign = "left";
  }
}

function drawAnodeHazardHud() {
  const hottest = anodes.reduce((highest, anode) => anode.temperature > highest.temperature ? anode : highest, anodes[0] || { temperature: 32, state: "normal", id: "-" });
  if (!hottest) return;

  const warning = hottest.state === "warning" || hottest.state === "overheat";
  if (!warning) return;
  const overheat = hottest.state === "overheat";
  context.fillStyle = overheat ? "rgba(255, 58, 58, 0.22)" : "rgba(255, 177, 74, 0.18)";
  context.fillRect(displayWidth * 0.5 - 110, displayHeight * 0.34, 220, 34);
  context.strokeStyle = overheat ? "#ff5b67" : "#ffb14a";
  context.strokeRect(displayWidth * 0.5 - 110, displayHeight * 0.34, 220, 34);
  context.fillStyle = overheat ? "#ff5b67" : "#ffe1a3";
  context.font = "700 10px monospace";
  context.textAlign = "center";
  context.fillText(overheat ? `ANODE OVERHEAT // ${hottest.id.toUpperCase()}` : `ANODE WARNING // ${hottest.id.toUpperCase()}`, displayWidth * 0.5, displayHeight * 0.34 + 21);
  context.textAlign = "left";
}

function drawLabDetails() {
  context.fillStyle = "rgba(202, 216, 213, 0.28)";
  context.font = "10px monospace";
  context.fillText("TG-C// VACUUM LABORATORY", 24, displayHeight * 0.10 + 16);
  context.fillText("CHAMBER 01", displayWidth - 100, displayHeight - 24);
}

function moveToward(current, target, maximumDelta) {
  if (current < target) return Math.min(target, current + maximumDelta);
  if (current > target) return Math.max(target, current - maximumDelta);
  return target;
}

function update(deltaTime, elapsedTime) {
  updateBarrierPhases(deltaTime);
  updateAnodes(deltaTime);
  const variation = Math.sin(elapsedTime * 0.0007) * 0.08;
  temperature.textContent = `${(21.6 + variation).toFixed(1)}°C`;

  const movingLeft = keys.has("ArrowLeft") || keys.has("KeyA");
  const movingRight = keys.has("ArrowRight") || keys.has("KeyD");
  const direction = (movingRight ? 1 : 0) - (movingLeft ? 1 : 0);

  if (jumpQueued && player.grounded) {
    player.velocityY = -physics.jumpStrength;
    player.grounded = false;
  }
  jumpQueued = false;

  const targetVelocityX = direction * player.speed;
  if (direction !== 0) {
    const acceleration = player.grounded ? physics.groundAcceleration : physics.airAcceleration;
    player.velocityX = moveToward(player.velocityX, targetVelocityX, acceleration * deltaTime);
    player.facing = direction;
  } else {
    const deceleration = player.grounded ? physics.groundDeceleration : physics.airDeceleration;
    player.velocityX = moveToward(player.velocityX, 0, deceleration * deltaTime);
  }

  player.state = direction !== 0 && player.grounded ? "running" : "idle";
  player.x += player.velocityX * deltaTime;
  player.x = Math.max(0, Math.min(displayWidth - player.width, player.x));

  const previousBottom = player.y + player.height;
  player.velocityY += physics.gravity * deltaTime;
  player.y += player.velocityY * deltaTime;
  player.grounded = false;

  updateCurrent(deltaTime, elapsedTime);
  const floor = createPlatform(0, getFloorY(), displayWidth, displayHeight - getFloorY(), "floor");
  capstan.active = isPlayerInCapstanRange();
  if (!capstan.active) capstan.engaged = false;
  const operatingRatchet = capstan.active && capstan.engaged && keys.has("KeyE");

  if (operatingRatchet && capstan.chainLength > capstan.chainMinLength) {
    capstan.rotationVelocity = Math.min(3.4, capstan.rotationVelocity + physicsRatchetAcceleration * deltaTime);
    capstan.chainLength = Math.max(capstan.chainMinLength, capstan.chainLength - 18 * deltaTime);
    capstan.tension = Math.min(capstan.tensionMax, capstan.tension + 0.32 * deltaTime);

    const resistance = barge.weight * (0.65 + barge.currentResistance) + hauling.dragCoefficient * barge.weight + currentSystem.force;
    const availableForce = hauling.pullForce * capstan.tension * hauling.mechanicalEfficiency;
    if (availableForce >= hauling.minimumForce + resistance * 0.08) {
      const netForce = availableForce - resistance;
      barge.velocity -= Math.max(0, netForce / barge.weight) * deltaTime;
      barge.velocity = Math.max(-hauling.maxSpeed, barge.velocity);
    }
  } else {
    capstan.rotationVelocity *= Math.pow(0.08, deltaTime);
    capstan.tension = Math.max(0.15, capstan.tension - 0.12 * deltaTime);
  }

  barge.velocity -= barge.velocity * (1.8 + barge.currentResistance) * deltaTime;
  barge.velocity += currentSystem.force * currentSystem.direction / barge.weight * deltaTime;
  if (Math.abs(barge.velocity) < 0.05) barge.velocity = 0;
  barge.x += barge.velocity * deltaTime;
  barge.x = Math.max(barge.destinationX - barge.width * 0.5, Math.min(displayWidth - barge.width - 12, barge.x));
  if (barge.x <= barge.destinationX - barge.width * 0.5 || barge.x >= displayWidth - barge.width - 12) {
    barge.velocity = 0;
  }

  capstan.rotation += capstan.rotationVelocity * deltaTime;
  capstan.ratchetActive = operatingRatchet;
  capstan.ratchetPulse = operatingRatchet
    ? 0.55 + Math.sin(elapsedTime * 0.018) * 0.35
    : Math.max(0, capstan.ratchetPulse - deltaTime * 2);

  const surfaces = [floor].concat(getPlatforms());
  const playerLeft = player.x;
  const playerRight = player.x + player.width;
  let landingSurface = null;

  for (const surface of surfaces) {
    const horizontallyAligned = playerRight > surface.left && playerLeft < surface.right;
    const crossedSurface = previousBottom <= surface.top + 3
      && player.y + player.height >= surface.top;

    if (horizontallyAligned && crossedSurface && player.velocityY >= 0) {
      if (!landingSurface || surface.top < landingSurface.top) landingSurface = surface;
    }
  }

  resolveBarrierCollisions();
  resolveAnodeCollisions();
  resolveBargeBarrierCollisions();

  if (landingSurface) {
    player.y = landingSurface.top - player.height;
    player.velocityY = 0;
    player.grounded = true;
  } else if (player.y + player.height > getFloorY()) {
    player.y = getFloorY() - player.height;
    player.velocityY = 0;
    player.grounded = true;
  }
}

function drawPlayer(time) {
  const running = player.state === "running";
  const stride = running ? Math.sin(time * 0.018) * 5 : 0;
  const bob = running ? Math.sin(time * 0.036) * 1.5 : Math.sin(time * 0.003) * 0.6;

  context.save();
  context.translate(player.x + player.width * 0.5, player.y + player.height * 0.5 + bob);
  context.scale(player.facing, 1);

  context.fillStyle = "rgba(0, 0, 0, 0.32)";
  context.beginPath();
  context.ellipse(0, player.height * 0.49 - bob, player.width * 0.62, 5, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#26343a";
  context.fillRect(-player.width * 0.34, -player.height * 0.08, player.width * 0.68, player.height * 0.38);

  context.fillStyle = "#aeb9b5";
  context.beginPath();
  context.arc(0, -player.height * 0.30, player.width * 0.29, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#11191d";
  context.fillRect(player.width * 0.08, -player.height * 0.35, player.width * 0.23, player.height * 0.13);
  context.fillStyle = "#77d8cb";
  context.fillRect(player.width * 0.18, -player.height * 0.325, player.width * 0.09, 3);

  context.strokeStyle = "#59676b";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(-player.width * 0.18, player.height * 0.27);
  context.lineTo(-player.width * 0.18 + stride, player.height * 0.47);
  context.moveTo(player.width * 0.18, player.height * 0.27);
  context.lineTo(player.width * 0.18 - stride, player.height * 0.47);
  context.stroke();

  context.strokeStyle = "#ffb14a";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(-player.width * 0.31, 0);
  context.lineTo(-player.width * 0.31, player.height * 0.28);
  context.moveTo(player.width * 0.31, 0);
  context.lineTo(player.width * 0.31, player.height * 0.28);
  context.stroke();

  context.restore();
}

function render(elapsedTime) {
  clearCanvas();
  drawLaboratoryBackground(elapsedTime);
  drawPipes();
  drawPlatforms();
  drawTungstenMachinery(elapsedTime);
  drawAtmosphericLighting(elapsedTime);
  drawCurrentEffects(elapsedTime);
  drawBarriers(elapsedTime);
  drawAnodes(elapsedTime);
  drawDestination();
  drawBarge(elapsedTime);
  drawCapstan(elapsedTime);
  drawLabDetails();
  drawAnodeHazardHud();
  drawHaulProgressHud();
  drawBarrierPhaseHud();
  drawCapstanInteractionHud();
  drawPlayer(elapsedTime);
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
  window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD", "KeyE"].includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    }
    if (event.code === "KeyE" && !event.repeat && capstan.active) {
      capstan.engaged = true;
    }
    if (event.code === "Space" && !event.repeat) {
      event.preventDefault();
      jumpQueued = true;
    }
  });
  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
    if (event.code === "KeyE") capstan.engaged = false;
  });
  window.addEventListener("blur", () => keys.clear());

  if ("ResizeObserver" in window) {
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);
  }

  window.requestAnimationFrame(gameLoop);
}

initializeGame();
