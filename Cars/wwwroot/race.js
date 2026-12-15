const form = document.querySelector("#race-form");
const controls = document.querySelector("#route-controls");
const flag = document.querySelector("#race-button");
const flagIcon = document.querySelector("#flag-icon");
const flagLabel = document.querySelector("#flag-label");
const status = document.querySelector("#race-status");
const endpoints = document.querySelector("#race-endpoints");
const canvas = document.querySelector("#race-map");
const ctx = canvas.getContext("2d");
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2, signDisplay: "negative" });
const origin = { x: 0, y: 0 };
const directions = [[1, 0], [0, -1], [-1, 0], [0, 1]];
const turnTime = 500;
const cars = [
    { key: "alpha", name: "Carson Hocevar", number: "77", heading: 0, firstDistance: 60 },
    { key: "bravo", name: "Corey Heim", number: "67", heading: 2, firstDistance: 40 },
];

let race = null;
let elapsed = 0;
let finished = false;
let nextLegId = 0;

function addLeg(car, value = "") {
    const leg = document.createElement("li");
    const label = document.createElement("label");
    const input = document.createElement("input");
    const id = `distance-${++nextLegId}`;
    label.htmlFor = id;
    input.id = id;
    input.type = "number";
    input.min = "0.01";
    input.max = "10000";
    input.step = "0.01";
    input.required = true;
    input.value = value;
    leg.append(label, input);

    if (car.legs.children.length > 0) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "remove-leg";
        remove.textContent = "\u00d7";
        remove.addEventListener("click", () => {
            const nextInput = leg.nextElementSibling?.querySelector("input");
            leg.remove();
            labelLegs(car);
            resetRace();
            (nextInput ?? car.addTurn).focus();
        });
        leg.append(remove);
    }

    car.legs.append(leg);
    labelLegs(car);
    return input;
}

function labelLegs(car) {
    Array.from(car.legs.children).forEach((leg, index) => {
        const distance = index === 0 ? "Start distance" : `After turn ${index}`;
        leg.querySelector("label").textContent = distance;
        leg.querySelector("input").setAttribute("aria-label", `${car.name}: ${distance}`);
        leg.querySelector("button")?.setAttribute("aria-label", `Remove turn ${index} for ${car.name}`);
    });
}

function buildRoute(car) {
    const distances = Array.from(car.legs.querySelectorAll("input"), (input) => input.valueAsNumber);
    let from = origin;
    let start = 0;
    const legs = distances.map((distance, index) => {
        const heading = car.heading + index;
        const [dx, dy] = directions[heading % directions.length];
        const to = { x: from.x + dx * distance, y: from.y + dy * distance };
        const end = start + Math.max(450, Math.min(1800, distance * 20));
        const leg = { from, to, start, end, angle: heading * Math.PI / 2 };
        from = to;
        start = end + turnTime;
        return leg;
    });
    const last = legs.at(-1);
    return { car, legs, finish: last.to, duration: last.end };
}

function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    const pixelsWide = Math.round(width * ratio);
    const pixelsHigh = Math.round(height * ratio);
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
        canvas.width = pixelsWide;
        canvas.height = pixelsHigh;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);

    let minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (const route of race ?? []) {
        for (const { to } of route.legs) {
            minX = Math.min(minX, to.x);
            maxX = Math.max(maxX, to.x);
            minY = Math.min(minY, to.y);
            maxY = Math.max(maxY, to.y);
        }
    }
    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const scale = spanX || spanY ? Math.min(
        spanX ? (width - Math.min(104, width / 2)) / spanX : Infinity,
        spanY ? (height - 104) / spanY : Infinity,
    ) : 1;
    const zeroX = width / 2 - (minX + maxX) / 2 * scale;
    const zeroY = height / 2 + (minY + maxY) / 2 * scale;
    const project = ({ x, y }) => [zeroX + x * scale, zeroY - y * scale];

    ctx.strokeStyle = "#23363f";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = zeroX % 28; x < width; x += 28) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
    }
    for (let y = zeroY % 28; y < height; y += 28) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
    }
    ctx.stroke();
    ctx.strokeStyle = "#4d656f";
    ctx.beginPath();
    ctx.moveTo(0, zeroY);
    ctx.lineTo(width, zeroY);
    ctx.moveTo(zeroX, 0);
    ctx.lineTo(zeroX, height);
    ctx.stroke();
    ctx.fillStyle = "#c1d3d9";
    ctx.font = "12px system-ui";
    ctx.fillText("(0, 0)", zeroX + 14, zeroY + 43);

    const markers = race ? race.map((route) => drawRoute(route, project)) : cars.map((car) => ({
        car, x: zeroX, y: zeroY, angle: car.heading * Math.PI / 2,
    }));

    if (finished) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(...project(race[0].finish));
        ctx.lineTo(...project(race[1].finish));
        ctx.stroke();
        ctx.setLineDash([]);
    }

    const overlap = Math.hypot(markers[0].x - markers[1].x, markers[0].y - markers[1].y);
    markers.forEach(({ car, x, y, angle }, index) => {
        // Separate overlapping icons visually without moving their plotted points.
        const offset = (index === 0 ? -1 : 1) * Math.max(0, 22 - overlap / 2);
        drawCar(car, x, y + offset, angle);
    });
}

function drawRoute({ car, legs }, project) {
    ctx.strokeStyle = car.color;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(...project(origin));
    let position = origin;
    let angle = legs[0].angle;
    for (const [index, leg] of legs.entries()) {
        const fraction = Math.min(1, (elapsed - leg.start) / (leg.end - leg.start));
        position = {
            x: leg.from.x + (leg.to.x - leg.from.x) * fraction,
            y: leg.from.y + (leg.to.y - leg.from.y) * fraction,
        };
        ctx.lineTo(...project(position));
        angle = leg.angle;
        const next = legs[index + 1];
        if (next && elapsed >= leg.end && elapsed < next.start) {
            const progress = (elapsed - leg.end) / turnTime;
            angle += Math.max(0, (progress - 0.4) / 0.6) * Math.PI / 2;
        }
        if (!next || elapsed < next.start) break;
    }
    ctx.stroke();
    const [x, y] = project(position);
    return { car, x, y, angle };
}

function drawCar({ color, number }, x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = "#080b0f";
    for (const wheelX of [-15, 9]) {
        ctx.fillRect(wheelX, -11, 6, 22);
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-21, -9, 42, 18, [2, 5, 5, 2]);
    ctx.fill();

    ctx.fillStyle = "#10151c";
    ctx.fillRect(-21, -7, 3, 14);
    ctx.fillRect(-9, -6, 18, 12);
    ctx.fillStyle = "#385067";
    ctx.beginPath();
    ctx.moveTo(9, -6);
    ctx.lineTo(13, -4);
    ctx.lineTo(13, 4);
    ctx.lineTo(9, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#f4f8fc";
    ctx.fillRect(17, -6, 2, 3);
    ctx.fillRect(17, 3, 2, 3);

    // Keep the roof number readable as the car turns.
    ctx.rotate(-angle);
    ctx.font = "bold 9px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(number, 0, 0);
    ctx.restore();
}

function resetRace() {
    if (!finished) return;
    race = null;
    elapsed = 0;
    finished = false;
    flag.classList.remove("finished");
    flagIcon.textContent = "\u2691";
    flagLabel.textContent = "Start race";
    status.textContent = "Ready at the starting line.";
    endpoints.hidden = true;
    canvas.setAttribute("aria-label", "Race map showing both cars starting at the origin.");
    draw();
}

function finishRace() {
    const [a, b] = race.map((route) => route.finish);
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    const point = ({ x, y }) => `(${number.format(x)}, ${number.format(y)})`;
    const result = `Finish distance: ${number.format(distance)} units`;
    const coordinates = `Carson Hocevar: ${point(a)} \u00b7 Corey Heim: ${point(b)}`;
    finished = true;
    flag.classList.add("finished");
    flagIcon.textContent = "\u{1f3c1}";
    flagLabel.textContent = "Race again";
    status.textContent = result;
    endpoints.textContent = coordinates;
    endpoints.hidden = false;
    canvas.setAttribute("aria-label", `Completed race map. ${result}. ${coordinates}.`);
    controls.disabled = false;
    flag.disabled = false;
}

if (ctx) {
    for (const car of cars) {
        const panel = document.querySelector(`.route[data-car="${car.key}"]`);
        car.color = getComputedStyle(panel).getPropertyValue("--car").trim();
        car.legs = panel.querySelector(".legs");
        car.addTurn = panel.querySelector(".add-turn");
        addLeg(car, car.firstDistance);
        car.addTurn.addEventListener("click", () => {
            const input = addLeg(car);
            resetRace();
            input.focus();
        });
    }
    flag.disabled = false;
    form.addEventListener("input", resetRace);
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (flag.disabled) return;
        resetRace();
        race = cars.map(buildRoute);
        elapsed = 0;
        controls.disabled = true;
        flag.disabled = true;
        flagLabel.textContent = "Race in progress";
        status.textContent = "The cars are racing.";
        canvas.setAttribute("aria-label", "Race map showing both cars driving their planned routes.");
        const duration = Math.max(...race.map((route) => route.duration));
        let started;
        function frame(now) {
            started ??= now;
            elapsed = Math.min(now - started, duration);
            if (elapsed === duration) finishRace();
            draw();
            if (elapsed < duration) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    });
    new ResizeObserver(draw).observe(canvas);
} else {
    status.textContent = "This browser could not initialize the race map.";
}
