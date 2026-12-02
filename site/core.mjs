import { states } from './state.mjs';

const blades = [
  {
    center: [145, 263], separation: [-1, 0],
    outline: 'M231 16 C184 58 93 151 59 225 C18 314 66 400 147 478 C135 398 155 316 182 234 C203 161 213 95 231 16 Z',
    face: 'M230 18 C157 98 74 209 67 281 C60 362 113 424 147 478 C119 386 132 294 163 224 C193 155 221 76 230 18 Z',
    inner: 'M231 16 C196 142 114 285 147 478 C130 385 189 251 207 161 C215 102 224 47 231 16 Z',
    seam: 'M231 17 C198 127 160 215 145 289 C131 356 132 427 147 478',
    reflection: [87, 291, 68, 167, -.36],
  },
  {
    center: [276, 277], separation: [1, -.1],
    outline: 'M245 140 C281 178 328 192 346 242 C372 316 301 382 229 419 C277 353 295 270 245 140 Z',
    face: 'M246 141 C281 194 334 217 336 270 C338 327 290 374 230 418 C315 377 359 315 347 258 C335 204 282 181 246 141 Z',
    inner: 'M245 140 C274 203 299 256 290 306 C285 345 259 382 229 419 C294 370 313 311 308 275 C303 229 274 185 245 140 Z',
    seam: 'M245 141 C277 205 310 240 312 285 C313 334 274 389 230 418',
    reflection: [328, 284, 38, 99, .39],
  },
  {
    center: [196, 389], separation: [.52, .5],
    outline: 'M244 296 C207 317 176 340 165 382 C157 408 156 434 152 468 C170 432 197 410 217 376 C229 352 237 325 244 296 Z',
    face: 'M243 297 C201 331 174 371 166 418 C162 437 157 451 151 467 C162 420 160 384 185 352 C201 328 225 309 243 297 Z',
    inner: 'M243 298 C212 351 190 361 177 405 C168 433 158 452 152 467 C168 445 177 431 195 407 C218 376 231 341 243 298 Z',
    seam: 'M243 297 C213 347 186 374 178 407 C170 435 160 451 152 467',
    reflection: [190, 369, 29, 72, .59],
  },
].map(blade => ({
  ...blade,
  outline: new Path2D(blade.outline), face: new Path2D(blade.face),
  inner: new Path2D(blade.inner), seam: new Path2D(blade.seam),
}));

function linear(ctx, line, stops) {
  const gradient = ctx.createLinearGradient(...line);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

function paintBlade(ctx, blade, energy, sway, index) {
  const [cx, cy] = blade.center;
  ctx.save();
  ctx.translate(blade.separation[0] * energy * 15, blade.separation[1] * energy * 9);
  ctx.translate(cx, cy);
  ctx.rotate(sway * (index === 1 ? -1.1 : .58));
  ctx.translate(-cx, -cy);
  ctx.save();
  ctx.clip(blade.outline);
  const opacity = ctx.globalAlpha;
  ctx.fillStyle = linear(ctx, [cx - 64, cy + 65, cx + 73, cy - 74], [
    [0, '#e4dad3'], [.065, '#52585e'], [.13, '#b3afb3'], [.245, '#252730'],
    [.39, '#505159'], [.53, '#1b1e27'], [.62, '#747781'], [.725, '#d6cec5'],
    [.79, '#f9e8cf'], [.836, '#7d7471'], [.92, '#bdc4cc'], [1, '#494853'],
  ]);
  ctx.fill(blade.outline);
  ctx.fillStyle = linear(ctx, [cx - 82, cy - 86, cx + 70, cy + 38], [
    [0, '#d9ddd8'], [.28, '#a5a6a4'], [.35, '#eed4b6'], [.40, '#fcf7ee'],
    [.475, '#9d877b'], [.52, '#413c43'], [.57, '#bfc6d2'],
    [.67, '#edebe6'], [.79, '#666a78'], [1, '#f2d9c4'],
  ]);
  ctx.globalAlpha = opacity * .76;
  ctx.fill(blade.face);
  ctx.globalAlpha = opacity;
  ctx.fillStyle = linear(ctx, [cx - 33, cy + 95, cx + 57, cy - 83], [
    [0, '#2e333b'], [.20, '#777989'], [.27, '#cdd3df'], [.33, '#f3e8d8'],
    [.40, '#977c67'], [.49, '#464453'], [.60, '#161924'], [.76, '#858897'], [1, '#dfd4ca'],
  ]);
  ctx.fill(blade.inner);

  const [x, y, rx, ry, angle] = blade.reflection;
  ctx.save();
  ctx.translate(x + sway * 105, y);
  ctx.rotate(angle);
  ctx.scale(rx, ry);
  const bloom = ctx.createRadialGradient(.04, .01, .04, 0, 0, 1);
  bloom.addColorStop(0, `rgba(237,240,249,${.65 + energy * .20})`);
  bloom.addColorStop(.44, 'rgba(214,215,230,.27)');
  bloom.addColorStop(1, 'rgba(182,189,232,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  ctx.strokeStyle = linear(ctx, [cx, cy - 180, cx, cy + 182], [
    [0, 'rgba(255,244,221,.7)'], [.23, 'rgba(247,219,185,.88)'],
    [.36, 'rgba(166,180,215,.25)'], [.62, 'rgba(205,211,234,.72)'],
    [.81, 'rgba(227,182,125,.9)'], [1, 'rgba(255,229,192,.7)'],
  ]);
  ctx.lineWidth = 1.15;
  ctx.stroke(blade.seam);
  ctx.restore();
  ctx.lineWidth = .82;
  ctx.strokeStyle = linear(ctx, [cx - 61, cy - 133, cx + 52, cy + 186], [
    [0, '#b4b7c2'], [.22, '#fce2c3'], [.4, '#555867'],
    [.53, '#d5ccd0'], [.72, '#8d8d9a'], [1, '#e2c2a8'],
  ]);
  ctx.stroke(blade.outline);
  ctx.restore();
}

export function createCore(canvas, { lowMotion }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { update() {}, level() {}, beat() {}, refresh() {} };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 'BOOTING';
  let width = 0, height = 0, frame, last = 0, amplitude = 0, boundaryAt = -1000;
  const began = performance.now();

  function render(now) {
    if (!width || !height) return;
    const still = reduced.matches || lowMotion();
    const elapsed = still ? 0 : (now - began) / 1000;
    const sway = Math.sin(elapsed * .4) * .024;
    const pulse = Math.max(0, 1 - (now - boundaryAt) / 460) * .13;
    const baseline = current === 'LISTENING' || current === 'VOICE_DETECTED' ? .105 : 0;
    const energy = still ? 0 : Math.min(.38, baseline + amplitude * .85 + pulse) * states[current][1];
    amplitude *= .86;
    const scale = Math.min(width / 408, height / 510);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    ctx.rotate(sway);
    ctx.translate(-199, -251 + Math.sin(elapsed * .45) * 2);
    const halo = ctx.createRadialGradient(198, 273, 30, 198, 273, 194);
    halo.addColorStop(0, 'rgba(134,133,155,.11)');
    halo.addColorStop(1, 'rgba(122,126,157,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(4, 79, 388, 388);
    ctx.globalAlpha = still ? 1 : .14 + .86 * Math.min(1, elapsed / .48);
    for (const [index, blade] of blades.entries()) paintBlade(ctx, blade, energy, sway, index);
    ctx.restore();
  }

  function animate(now) {
    frame = undefined;
    if (document.hidden || reduced.matches || lowMotion()) return;
    if (now - last >= 38) {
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

  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    width = box.width;
    height = box.height;
    const density = Math.min(devicePixelRatio || 1, width < 400 ? 1.25 : 1.5);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    refresh();
  }).observe(canvas);
  reduced.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  return {
    refresh,
    update(next) { current = next; if (reduced.matches || lowMotion()) refresh(); },
    level(value) { amplitude = value; },
    beat() { boundaryAt = performance.now(); },
  };
}
