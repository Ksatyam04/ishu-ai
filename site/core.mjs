import { states } from './state.mjs';

const tau = Math.PI * 2;
const points = Array.from({ length: 360 }, (_, index) => {
  const y = 1 - 2 * (index + .5) / 360;
  const angle = index * 2.399963;
  const radius = Math.sqrt(1 - y * y);
  return [Math.cos(angle) * radius, y, Math.sin(angle) * radius, index];
});

export function createCore(canvas, { lowMotion }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { update() {}, level() {}, beat() {}, refresh() {} };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 'BOOTING';
  let width, height, scale, frame, last = 0, amplitude = 0, wordAt = -1000;
  let tint = 174;
  const began = performance.now();

  function render(now) {
    if (!width || !height) return;
    const reduced = reduce.matches || lowMotion();
    const time = reduced ? .2 : now / 1000;
    const age = reduced ? 1 : Math.min(1, (now - began) / 490);
    const [_, hue, energy] = states[current];
    tint = reduced ? hue : tint + (hue - tint) * .23;
    const speechWave = Math.max(0, 1 - (now - wordAt) / 315) * .11;
    const audio = Math.min(.34, amplitude * 1.6 + speechWave);
    amplitude *= .84;
    const radius = Math.min(width, height) * .34 * (.82 + .18 * age);
    const centerX = width / 2;
    const centerY = height / 2;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(centerX, centerY);
    const fog = ctx.createRadialGradient(-radius * .16, -radius * .05, 0, 0, 0, radius * 1.25);
    fog.addColorStop(0, `hsla(${tint},70%,62%,${.2 + audio})`);
    fog.addColorStop(.46, `hsla(${tint + 18},62%,43%,.14)`);
    fog.addColorStop(1, 'transparent');
    ctx.fillStyle = fog;
    ctx.fillRect(-radius * 1.25, -radius * 1.25, radius * 2.5, radius * 2.5);

    for (const [distance, opacity] of [[1.08, .41], [1.19, .16], [1.32, .3], [1.39, .11]]) {
      ctx.beginPath();
      ctx.lineWidth = 1;
      ctx.strokeStyle = `hsla(${tint + 8},45%,74%,${opacity})`;
      ctx.arc(0, 0, radius * distance, 0, tau);
      ctx.stroke();
    }
    for (let tick = 0; tick < 96; tick++) {
      const angle = tick * tau / 96;
      const length = radius * (tick % 8 === 0 ? .065 : .019);
      const inner = radius * 1.28;
      const x = Math.cos(angle), y = Math.sin(angle);
      ctx.beginPath();
      ctx.strokeStyle = tick % 8 === 0 ? '#8edac8aa' : '#84aabc59';
      ctx.moveTo(x * inner, y * inner);
      ctx.lineTo(x * (inner + length), y * (inner + length));
      ctx.stroke();
    }
    for (const [angle, length, weight] of [[.17, .81, 2], [2.06, .39, 3], [3.42, .63, 1], [4.97, .48, 2]]) {
      const offset = Math.sin(time * .25) * .22;
      ctx.beginPath();
      ctx.lineWidth = weight;
      ctx.strokeStyle = `hsla(${tint},77%,79%,${energy * .68})`;
      ctx.arc(0, 0, radius * 1.19, angle + offset, angle + length + offset);
      ctx.stroke();
    }

    const rotation = time * (.13 + energy * .055);
    const ca = Math.cos(rotation), sa = Math.sin(rotation);
    const visible = points.map(([x, y, z, i]) => {
      const depth = z * ca - x * sa;
      const px = x * ca + z * sa;
      const py = y * .866 - depth * .5;
      const pz = y * .5 + depth * .866;
      const ripple = Math.sin(9 * y - 1.65 * time + 3 * depth);
      const deform = (.92 + .125 * ripple + audio * (1 + ripple) - .27 * (1 - age) * (i % 5 - 2)) * radius;
      return [px * deform, py * deform, pz];
    }).sort((a, b) => a[2] - b[2]);
    for (const [x, y, depth] of visible) {
      const near = (depth + 1) / 2;
      const size = (0.68 + near * 1.44) * Math.max(.7, radius / 185);
      ctx.fillStyle = `hsla(${tint + 17 * (1 - near)},72%,${54 + 40 * near}%,${(.23 + .67 * near) * age})`;
      ctx.fillRect(x, y, size, size);
    }
    for (const orientation of [-.66, .74, 2.06]) {
      ctx.beginPath();
      ctx.lineWidth = 1;
      ctx.strokeStyle = `hsla(${tint},80%,73%,${(.28 + .4 * audio) * age})`;
      ctx.ellipse(0, 0, radius * 1.03, radius * .48, orientation + Math.sin(time / 6) * .21, 0, tau);
      ctx.stroke();
    }
    const glint = radius * (.13 + audio * .21);
    const center = ctx.createRadialGradient(0, 0, 0, 0, 0, glint * 2.7);
    center.addColorStop(0, '#eefff9');
    center.addColorStop(.21, `hsla(${tint},90%,75%,.7)`);
    center.addColorStop(1, 'transparent');
    ctx.fillStyle = center;
    ctx.fillRect(-glint * 3, -glint * 3, glint * 6, glint * 6);
    ctx.rotate(Math.PI / 4 + Math.sin(time * .5) * .13);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#b3fff1bd';
    ctx.strokeRect(-glint * .62, -glint * .62, glint * 1.24, glint * 1.24);
    ctx.restore();
  }

  function animate(now) {
    frame = undefined;
    if (document.hidden || reduce.matches || lowMotion()) return;
    if (now - last >= 32) {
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
    if (!reduce.matches && !lowMotion()) frame = requestAnimationFrame(animate);
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    scale = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    refresh();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  reduce.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  return {
    refresh,
    update(next) { current = next; if (reduce.matches || lowMotion()) refresh(); },
    level(value) { amplitude = value; },
    beat() { wordAt = performance.now(); },
  };
}
