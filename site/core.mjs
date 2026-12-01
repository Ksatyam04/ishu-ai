import { states } from './state.mjs';

const tau = Math.PI * 2;
const sections = 92;
const widthSteps = 8;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

const stride = widthSteps + 1;
const vertices = Array.from({ length: (sections + 1) * stride }, (_, index) => [
  Math.floor(index / stride) * tau / sections,
  (index % stride) / widthSteps - .5,
]);
const ribbon = [];
for (let i = 0; i < sections; i++) {
  for (let j = 0; j < widthSteps; j++) {
    const inner = i * stride + j;
    ribbon.push({ i, j, corners: [inner, inner + stride, inner + stride + 1, inner + 1] });
  }
}

function ribbonPoint(angle, across, tiltCos, tiltSin, reactive) {
  const turn = angle * .5 + 1.12;
  const shoulder = .69 + .054 * Math.sin(3 * angle + .6);
  const blade = across * (.75 + .12 * Math.cos(2 * angle));
  const radius = shoulder + blade * Math.cos(turn) + reactive * (.36 + .29 * Math.sin(2 * angle));
  const x = radius * Math.cos(angle);
  const y = radius * Math.sin(angle) + .08 * Math.cos(2 * angle - .45);
  const z = blade * Math.sin(turn) + .3 * Math.cos(angle - .7) + .16 * Math.sin(2 * angle);
  return [x * tiltCos - z * tiltSin, y, z * tiltCos + x * tiltSin];
}

function normalOf(a, b, c) {
  const u = b.map((value, index) => value - a[index]);
  const v = c.map((value, index) => value - a[index]);
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const length = Math.hypot(...normal) || 1;
  return normal.map(value => value / length);
}

function paint(i, j, normal, depth, reactive) {
  const [nx, ny, nz] = normal;
  const facing = nz < 0 ? -1 : 1;
  const light = Math.max(0, (-.55 * nx - .7 * ny + .45 * nz) * facing);
  const edge = Math.abs((j + .5) / widthSteps - .5) * 2;
  const grain = Math.sin(i * 2.31 + j * .25) * .75;
  const value = clamp(.16 + light * .52 + Math.pow(light, 7) * .22 + depth * .14 + Math.pow(edge, 4) * .14 + reactive * .31, .12, .98);
  return `rgb(${Math.round(43 + 209 * value + grain)},${Math.round(28 + 198 * value + grain)},${Math.round(24 + 178 * value + grain)})`;
}

export function createCore(canvas, { lowMotion }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { update() {}, level() {}, beat() {}, refresh() {} };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 'BOOTING';
  let width, height, frame, last = 0, amplitude = 0, boundaryAt = -1000;
  const began = performance.now();

  function render(now) {
    if (!width || !height) return;
    const still = reduced.matches || lowMotion();
    const elapsed = still ? 2.6 : (now - began) / 1000;
    const age = still ? 1 : Math.min(1, elapsed / .58);
    const intensity = states[current][1];
    const boundary = Math.max(0, 1 - (now - boundaryAt) / 425) * .095;
    const reactive = Math.min(.22, amplitude * 1.15 + boundary);
    amplitude *= .84;
    const scale = Math.min(width, height) * (.435 + age * .013);
    const tilt = .7 + Math.sin(elapsed * .83) * .052 + reactive * .42;
    const angle = -.53 + Math.sin(elapsed * .55) * .035;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const centerX = width / 2, centerY = height * .49;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(centerX, centerY);
    const ambience = ctx.createRadialGradient(0, 0, 0, 0, 0, scale * 1.15);
    ambience.addColorStop(0, `rgba(184,105,62,${.075 + reactive * .38})`);
    ambience.addColorStop(.55, 'rgba(178,104,69,.055)');
    ambience.addColorStop(1, 'transparent');
    ctx.fillStyle = ambience;
    ctx.fillRect(-scale * 1.2, -scale * 1.2, scale * 2.4, scale * 2.4);
    const tiltCos = Math.cos(tilt), tiltSin = Math.sin(tilt);
    const projected = vertices.map(([t, across]) => ribbonPoint(t, across, tiltCos, tiltSin, reactive));
    const faces = ribbon.map(({ i, j, corners }) => {
      const points = corners.map(index => projected[index]);
      return { i, j, points, z: points.reduce((sum, point) => sum + point[2], 0) / points.length };
    }).sort((a, b) => a.z - b.z);

    ctx.globalAlpha = .72 + .28 * age;
    ctx.lineJoin = 'round';
    ctx.lineWidth = (width < 400 ? .8 : .65);
    for (const { i, j, points, z } of faces) {
      ctx.beginPath();
      for (const [index, [x, y, depth]] of points.entries()) {
        const perspective = scale * (1 + depth * .14);
        const sx = (x * cos - y * sin) * perspective;
        const sy = (x * sin + y * cos) * perspective;
        if (index) ctx.lineTo(sx, sy);
        else ctx.moveTo(sx, sy);
      }
      ctx.closePath();
      const material = paint(i, j, normalOf(...points), z, reactive * intensity);
      ctx.fillStyle = material;
      ctx.strokeStyle = material;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function animate(now) {
    frame = undefined;
    if (document.hidden || reduced.matches || lowMotion()) return;
    if (now - last >= 36) {
      render(now);
      last = now;
    }
    frame = requestAnimationFrame(animate);
  }

  function refresh() {
    if (frame) cancelAnimationFrame(frame);
    frame = undefined;
    if (document.hidden) return;
    render(performance.now());
    if (!reduced.matches && !lowMotion()) frame = requestAnimationFrame(animate);
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    const density = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    refresh();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  reduced.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  return {
    refresh,
    update(next) { current = next; if (reduced.matches || lowMotion()) refresh(); },
    level(value) { amplitude = value; },
    beat() { boundaryAt = performance.now(); },
  };
}
