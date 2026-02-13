const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

let state = {
  speed: 0,
  hydrogen: 100,
  battery: 80,
  pressure: 350,
  temperature: 32,
  outsideTemp: 28,
  motorTemp: 35,
  efficiency: 94,
  powerSource: "HYDROGEN",
  mode: "STEADY",
  driveMode: "NORMAL",
  gear: "D",
  turnLeft: false,
  turnRight: false,
  warning: null
};

let inputs = {
  throttle: 0,
  brake: 0,
  regen: 0,
  load: 0
};

let prevSpeed = 0;
let prevThrottle = 0;
let transientTimer = 0;

setInterval(() => {
  /* ---------------- Drive scaling ---------------- */
  const driveFactor =
    state.driveMode === "ECO" ? 0.7 :
      state.driveMode === "SPORT" ? 1.3 : 1.0;

  const accelCmd = inputs.throttle * 2.5 * driveFactor;
  const brakeCmd = inputs.brake * 4.0;

  /* ---------------- Vehicle dynamics ---------------- */
  const rollingDrag = 0.04;
  const aeroDrag = 0.002 * state.speed;

  state.speed -= rollingDrag + aeroDrag;
  state.speed += accelCmd - brakeCmd;
  state.speed = Math.max(0, Math.min(160, state.speed));

  /* ---------------- Transient detection ---------------- */
  const speedDelta = state.speed - prevSpeed;
  const throttleDelta = inputs.throttle - prevThrottle;
  prevSpeed = state.speed;
  prevThrottle = inputs.throttle;

  // jerk or sudden torque demand
  if (Math.abs(speedDelta) > 3 || Math.abs(throttleDelta) > 0.4) {
    transientTimer = 6; // ~600 ms
  }

  if (transientTimer > 0) transientTimer--;

  /* ---------------- Power source logic ---------------- */
  const needsAssist =
    transientTimer > 0 ||
    state.hydrogen < 12 ||
    state.speed > 90;

  if (needsAssist) {
    state.powerSource = "BATTERY";
    state.mode = transientTimer > 0 ? "TRANSIENT ASSIST" : "PEAK ASSIST";

    // battery drain proportional to power, not time
    state.battery = Math.max(
      0,
      state.battery - inputs.throttle * 0.015
    );
  } else {
    state.powerSource = "HYDROGEN";
    state.mode = "STEADY";

    // hydrogen consumption steady-state
    state.hydrogen = Math.max(
      0,
      state.hydrogen - 0.015 * (state.speed / 60)
    );
  }

  /* ---------------- Regenerative braking ---------------- */
  if (inputs.regen > 0 && state.speed > 5) {
    state.battery = Math.min(
      100,
      state.battery + inputs.regen * 0.05
    );
    state.speed *= 0.99;
  }

  /* ---------------- Thermal model (FIXED) ---------------- */
  const powerLoad = accelCmd * (state.speed / 60);

  // heat generation
  state.temperature += powerLoad * 0.08;
  state.motorTemp += powerLoad * 0.12;

  // cooling (cannot go below ambient)
  const cooling = (state.temperature - state.outsideTemp) * 0.02;
  state.temperature -= cooling;
  state.motorTemp -= cooling * 0.6;

  state.temperature = Math.max(state.outsideTemp, state.temperature);
  state.motorTemp = Math.max(state.outsideTemp, state.motorTemp);

  /* ---------------- Pressure & efficiency ---------------- */
  state.pressure = 300 + state.hydrogen * 0.6;

  state.warning = null;
  if (state.temperature > 55) {
    state.warning = "THERMAL LIMIT";
    state.speed = Math.min(state.speed, 70);
  }
  if (state.temperature > 65) {
    state.warning = "EMERGENCY SHUTDOWN";
    state.speed = 0;
  }

  state.efficiency = Math.max(
    82,
    96 - (state.temperature - state.outsideTemp) * 0.15
  );

  io.emit("state", state);
}, 100);

/* ---------------- Socket IO ---------------- */
io.on("connection", socket => {
  socket.emit("state", state);

  socket.on("input", data => {
    if (data.outsideTemp !== undefined)
      state.outsideTemp = data.outsideTemp;

    if (data.driveMode) state.driveMode = data.driveMode;
    if (data.gear) state.gear = data.gear;
    if (data.turnLeft !== undefined) state.turnLeft = data.turnLeft;
    if (data.turnRight !== undefined) state.turnRight = data.turnRight;

    inputs = {
      throttle: Math.max(0, Math.min(1, data.throttle ?? inputs.throttle)),
      brake: Math.max(0, Math.min(1, data.brake ?? inputs.brake)),
      regen: Math.max(0, Math.min(1, data.regen ?? inputs.regen)),
      load: Math.max(0, Math.min(1, data.load ?? inputs.load))
    };
  });
});

server.listen(3000, () => {
  console.log("Simulator running → http://localhost:3000");
});
