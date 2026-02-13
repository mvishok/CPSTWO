const socket = io();
const norm = v => Number(v) / 100;

["throttle", "brake", "regen", "load"].forEach(id => {
  document.getElementById(id).addEventListener("input", e =>
    socket.emit("input", { [id]: norm(e.target.value) })
  );
});

outsideTemp.addEventListener("change", e =>
  socket.emit("input", { outsideTemp: Number(e.target.value) })
);

driveMode.addEventListener("change", e =>
  socket.emit("input", { driveMode: e.target.value })
);

gear.addEventListener("change", e =>
  socket.emit("input", { gear: e.target.value })
);

let L = false, R = false;
left.onclick = () => socket.emit("input", { turnLeft: (L = !L) });
right.onclick = () => socket.emit("input", { turnRight: (R = !R) });
