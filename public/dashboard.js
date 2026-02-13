const socket = io();

const $ = id => document.getElementById(id);

document.addEventListener("keydown", e => {
    if (e.key === "d") $("debug").hidden = !$("debug").hidden;
});

function updateSpeed(s) {
    const max = 120;
    const angle = -90 + (s / max) * 180;
    const arc = 377 - (s / max) * 377;

    // $("needle").setAttribute("transform", `rotate(${angle} 150 150)`);
    $("speedArc").style.strokeDashoffset = arc;

    $("speedArc").style.stroke =
        s < 40 ? "#4caf50" :
            s < 80 ? "#222" : "#d32f2f";
}

socket.on("state", s => {
    $("speedValue").textContent = Math.round(s.speed);
    updateSpeed(s.speed);

    // $("regenArc").style.strokeDashoffset =
    //     377 - s.battery / 100 * 377;

    $("hydrogen").textContent = Math.round(s.hydrogen) + "%";
    $("pressure").textContent = Math.round(s.pressure) + " bar";
    $("battery").textContent = Math.round(s.battery) + "%";
    $("temperature").textContent = Math.round(s.temperature) + "°C";
    $("efficiency").textContent = s.efficiency.toFixed(1) + "%";

    $("powerSource").textContent = s.powerSource;
    $("mode").textContent = s.driveMode;
    $("gear").textContent = String(s.gear);
    $("warning").textContent = s.warning || "";

    $("left").style.opacity = s.turnLeft ? 1 : 0.2;
    $("right").style.opacity = s.turnRight ? 1 : 0.2;

    $("debug").textContent = JSON.stringify(s, null, 2);
});
