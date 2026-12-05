/**
 * VANIA Pure Canvas 2D Brand Geometry & Animation Engine
 * Renders:
 *  - Exact 3-triangle geometric trapezoid logo mark (matching brand images)
 *  - Pure vector Canvas wordmark "VANIA" (zero font dependency, pixel-crisp at any DPR)
 *  - Choreographed pyramid-dance -> swap/spin -> magnetic trapezoid lock -> slide-reveal
 */

export interface TriState {
  x: number;
  y: number;
  rot: number; // radians, 0 = pointing UP, Math.PI = pointing DOWN
  scale: number;
  alpha: number;
}

// Smooth cubic/quintic/back easing functions
export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const easeOutQuart = (t: number): number =>
  1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

export const easeOutExpo = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
};

export const easeOutBack = (t: number, overshoot = 1.35): number => {
  const c = Math.min(1, Math.max(0, t));
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + overshoot * Math.pow(c - 1, 2);
};

export const easeInOutQuint = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c < 0.5 ? 16 * c * c * c * c * c : 1 - Math.pow(-2 * c + 2, 5) / 2;
};

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Triangle height ratio relative to base side length (sharp geometric ratio matching brand spec) */
export const TRI_HEIGHT_RATIO = 0.9;
/** Uniform inward scale creating crisp parallel black seams between assembled triangles */
export const SEAM_SCALE = 0.92;

/**
 * Computes centroid-relative final targets for the 3 triangles forming the VANIA trapezoid mark.
 * Outer bounding box centered at (0, 0): width = 1.5 * side, height = 2 * h.
 *  - [0] Top upright triangle
 *  - [1] Bottom-left upright triangle
 *  - [2] Middle-right inverted triangle (forms vertical diamond with [0])
 */
export function getTrapezoidTargets(side: number): [TriState, TriState, TriState] {
  const h = side * TRI_HEIGHT_RATIO;
  return [
    { x: 0.25 * side, y: -h / 3, rot: 0, scale: SEAM_SCALE, alpha: 1 },        // Top upright
    { x: -0.25 * side, y: (2 * h) / 3, rot: 0, scale: SEAM_SCALE, alpha: 1 }, // Bottom-left upright
    { x: 0.25 * side, y: h / 3, rot: Math.PI, scale: SEAM_SCALE, alpha: 1 },  // Center-right inverted
  ];
}

/**
 * Initial balanced pyramid positions: 1 triangle on top, 2 at the bottom.
 */
export function getPyramidSlots(side: number, spread = 1): [
  { x: number; y: number },
  { x: number; y: number },
  { x: number; y: number }
] {
  const h = side * TRI_HEIGHT_RATIO;
  return [
    { x: 0, y: -0.72 * h * spread },                   // Top
    { x: -0.7 * side * spread, y: 0.56 * h * spread }, // Bottom-left
    { x: 0.7 * side * spread, y: 0.56 * h * spread },  // Bottom-right
  ];
}

/**
 * Draws a single crisp triangle centered on its geometric centroid (0, 0).
 * When rot = 0, apex points straight UP (y = -2h/3), horizontal base at y = +h/3.
 */
export function drawCentroidTriangle(
  ctx: CanvasRenderingContext2D,
  state: TriState,
  side: number,
  color = '#FFFFFF',
  glowBlur = 0,
  glowColor = 'rgba(255,255,255,0.35)'
): void {
  if (state.alpha <= 0.004 || state.scale <= 0.004) return;
  const h = side * TRI_HEIGHT_RATIO;
  const halfBase = side * 0.5;

  ctx.save();
  ctx.globalAlpha *= clamp01(state.alpha);
  ctx.translate(state.x, state.y);
  ctx.rotate(state.rot);
  ctx.scale(state.scale, state.scale);

  if (glowBlur > 0) {
    ctx.shadowBlur = glowBlur;
    ctx.shadowColor = glowColor;
  }

  ctx.beginPath();
  ctx.moveTo(0, -(2 * h) / 3);
  ctx.lineTo(halfBase, h / 3);
  ctx.lineTo(-halfBase, h / 3);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/**
 * Computes metrics for the pure-Canvas vector wordmark "VANIA".
 * Returns total width and per-letter offsets for smooth staggered slide-in.
 */
export interface WordmarkMetrics {
  letterHeight: number;
  totalWidth: number;
  letters: Array<{
    char: 'V' | 'A' | 'N' | 'I';
    x: number;
    width: number;
  }>;
}

export function getVaniaWordmarkMetrics(markSide: number): WordmarkMetrics {
  const markH = markSide * TRI_HEIGHT_RATIO * 2;
  const H = markH * 0.62;
  const wV = H * 1.44;
  const wA = H * 1.44;
  const wN = H * 1.24;
  const wI = H * 0.27;

  // Optical kerning tailored for futuristic diagonal V-A and I-A pairings
  const kVA = H * 0.06;
  const kAN = H * 0.16;
  const kNI = H * 0.22;
  const kIA = H * 0.15;

  let cursor = 0;
  const letters: WordmarkMetrics['letters'] = [];

  letters.push({ char: 'V', x: cursor, width: wV });
  cursor += wV + kVA;
  letters.push({ char: 'A', x: cursor, width: wA });
  cursor += wA + kAN;
  letters.push({ char: 'N', x: cursor, width: wN });
  cursor += wN + kNI;
  letters.push({ char: 'I', x: cursor, width: wI });
  cursor += wI + kIA;
  letters.push({ char: 'A', x: cursor, width: wA });
  cursor += wA;

  return {
    letterHeight: H,
    totalWidth: cursor,
    letters,
  };
}

/**
 * Draws one geometric futuristic letter of "VANIA" in box [0..w] x [0..H].
 */
function drawVaniaGlyph(
  ctx: CanvasRenderingContext2D,
  char: 'V' | 'A' | 'N' | 'I',
  w: number,
  H: number,
  color: string
): void {
  ctx.fillStyle = color;
  const sw = H * 0.245; // horizontal stroke thickness on slanted legs

  switch (char) {
    case 'V': {
      const tipHalf = H * 0.125;
      const innerY = H - H * 0.265;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(sw * 1.08, 0);
      ctx.lineTo(w * 0.5, innerY);
      ctx.lineTo(w - sw * 1.08, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w * 0.5 + tipHalf, H - H * 0.03);
      ctx.quadraticCurveTo(w * 0.5, H + H * 0.015, w * 0.5 - tipHalf, H - H * 0.03);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'A': {
      const tipHalf = H * 0.125;
      const innerPeakY = H * 0.265;
      // Outer sleek chevron (exact inversion of V with clean futuristic proportions)
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(w * 0.5 - tipHalf, H * 0.03);
      ctx.quadraticCurveTo(w * 0.5, -H * 0.015, w * 0.5 + tipHalf, H * 0.03);
      ctx.lineTo(w, H);
      ctx.lineTo(w - sw * 1.08, H);
      ctx.lineTo(w * 0.5, innerPeakY);
      ctx.lineTo(sw * 1.08, H);
      ctx.closePath();
      ctx.fill();

      // Sleek wide horizontal crossbar positioned low-center matching the brand screenshot
      const barTop = H * 0.72;
      const barBottom = H * 0.905;
      // Interpolate left & right inner boundaries cleanly into legs
      const lxTop = lerp(w * 0.5, 0, barTop / H) + sw * 0.55;
      const rxTop = w - lxTop;
      const lxBot = lerp(w * 0.5, 0, barBottom / H) + sw * 0.55;
      const rxBot = w - lxBot;

      ctx.beginPath();
      ctx.moveTo(lxTop, barTop);
      ctx.lineTo(rxTop, barTop);
      ctx.lineTo(rxBot, barBottom);
      ctx.lineTo(lxBot, barBottom);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'N': {
      const stem = H * 0.24;
      ctx.beginPath();
      // Left vertical stem + diagonal + right vertical stem as single crisp vector polygon
      ctx.moveTo(0, 0);
      ctx.lineTo(stem * 1.06, 0);
      ctx.lineTo(w - stem, H * 0.65);
      ctx.lineTo(w - stem, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, H);
      ctx.lineTo(w - stem * 1.06, H);
      ctx.lineTo(stem, H * 0.35);
      ctx.lineTo(stem, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'I': {
      ctx.beginPath();
      ctx.rect(0, 0, w, H);
      ctx.fill();
      break;
    }
  }
}

/**
 * Draws the full "VANIA" Canvas vector wordmark with optional slide progress [0..1],
 * clipped precisely along a slanted reveal edge trailing behind the trapezoid mark.
 */
export function drawVaniaWordmark(
  ctx: CanvasRenderingContext2D,
  markCenterX: number,
  centerY: number,
  markSide: number,
  revealProgress: number,
  color = '#FFFFFF',
  glowBlur = 0
): void {
  const p = clamp01(revealProgress);
  if (p <= 0.001) return;

  const markW = markSide * 1.5;
  const markH = markSide * TRI_HEIGHT_RATIO * 2;
  const gap = markSide * 0.62;
  const metrics = getVaniaWordmarkMetrics(markSide);
  const H = metrics.letterHeight;

  const targetLeftX = markCenterX + markW * 0.5 + gap;
  const topY = centerY - H * 0.52;

  ctx.save();

  // Clip strictly along the exact right chevron boundary of the 3-triangle trapezoid
  // so every letter of "VANIA" literally emerges flush from behind the trapezoid edges!
  const h = markSide * TRI_HEIGHT_RATIO;
  const topApexX = markCenterX + markSide * 0.25;
  const rightMidX = markCenterX + markSide * 0.71;
  const pad = markH * 1.4;
  // Extend upper & lower diagonals proportionally to ±pad
  const slopeDx = topApexX - rightMidX; // negative (leans left away from midline)
  const extX = rightMidX + slopeDx * (pad / h);
  ctx.beginPath();
  ctx.moveTo(extX, centerY - pad);
  ctx.lineTo(rightMidX, centerY);
  ctx.lineTo(extX, centerY + pad);
  ctx.lineTo(targetLeftX + metrics.totalWidth + pad * 2, centerY + pad);
  ctx.lineTo(targetLeftX + metrics.totalWidth + pad * 2, centerY - pad);
  ctx.closePath();
  ctx.clip();

  if (glowBlur > 0) {
    ctx.shadowBlur = glowBlur;
    ctx.shadowColor = 'rgba(255,255,255,0.28)';
  }

  // Smooth whole-word slide out from behind trapezoid + delicate per-letter stagger
  const masterSlide = easeOutQuart(p);
  const fullSlideDist = metrics.totalWidth + gap * 1.45;

  metrics.letters.forEach((glyph, idx) => {
    // Letter 0 (V) leads slightly, followed smoothly by A, N, I, A
    const staggerDelay = idx * 0.055;
    const localP = clamp01((p - staggerDelay) / (1 - staggerDelay * 0.92));
    const localEase = easeOutExpo(localP);

    const baseX = targetLeftX + glyph.x - (1 - masterSlide) * fullSlideDist;
    const microOffset = -(1 - localEase) * (H * 0.32);

    ctx.save();
    ctx.globalAlpha *= clamp01(localP * 1.7);
    ctx.translate(baseX + microOffset, topY);
    drawVaniaGlyph(ctx, glyph.char, glyph.width, H, color);
    ctx.restore();
  });

  ctx.restore();
}

/**
 * Smooth quadratic Bezier arc interpolation between two points with perpendicular curve lift.
 */
function arcPoint(
  a: { x: number; y: number },
  b: { x: number; y: number },
  t: number,
  bend: number
): { x: number; y: number } {
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // Perpendicular vector
  const cx = mx - dy * bend;
  const cy = my + dx * bend;
  const inv = 1 - t;
  return {
    x: inv * inv * a.x + 2 * inv * t * cx + t * t * b.x,
    y: inv * inv * a.y + 2 * inv * t * cy + t * t * b.y,
  };
}

/**
 * Evaluates triangle states for a looping/timed 3-triangle loading dance.
 * @param progress normalized progress in [0..1]
 *   - 0.00..0.14: spring spawn in 2-bottom 1-top pyramid
 *   - 0.14..0.44: swap cycle 1 (curved orbit + synchronized crisp spin)
 *   - 0.44..0.72: swap cycle 2 (reverse-snap flourish + lift)
 *   - 0.72..1.00: magnetic convergence into exact VANIA 3-triangle trapezoid
 */
export function evaluateTriangleDance(
  progress: number,
  side: number,
  cycles: 1 | 2 = 2
): {
  triangles: [TriState, TriState, TriState];
  lockFlash: number; // 0..1 bright pulse right when trapezoid snaps shut
  orbitAlpha: number;
} {
  const p = clamp01(progress);
  const targets = getTrapezoidTargets(side);
  const slots = getPyramidSlots(side, 1.0);

  if (cycles === 1) {
    // Crisp fast transition loader (used on clicks / route transitions)
    if (p < 0.16) {
      const t = easeOutBack(p / 0.16, 1.25);
      return {
        triangles: [
          { x: slots[0].x * (0.4 + 0.6 * t), y: slots[0].y * (0.4 + 0.6 * t), rot: (1 - t) * -0.5, scale: 0.78 * t, alpha: clamp01((p / 0.16) * 1.8) },
          { x: slots[1].x * (0.4 + 0.6 * t), y: slots[1].y * (0.4 + 0.6 * t), rot: (1 - t) * 0.5, scale: 0.78 * t, alpha: clamp01((p / 0.16) * 1.8) },
          { x: slots[2].x * (0.4 + 0.6 * t), y: slots[2].y * (0.4 + 0.6 * t), rot: (1 - t) * -0.5, scale: 0.78 * t, alpha: clamp01((p / 0.16) * 1.8) },
        ],
        lockFlash: 0,
        orbitAlpha: t * 0.22,
      };
    }
    if (p < 0.58) {
      // Snappy clockwise position swap (2 bottom, 1 top trading places!)
      const u = easeInOutCubic((p - 0.16) / 0.42);
      const p0 = arcPoint(slots[0], slots[2], u, 0.28);
      const p1 = arcPoint(slots[1], slots[0], u, 0.28);
      const p2 = arcPoint(slots[2], slots[1], u, 0.28);
      const spin = u * ((Math.PI * 2) / 3);
      const pulse = 0.78 + Math.sin(u * Math.PI) * 0.1;
      return {
        triangles: [
          { x: p0.x, y: p0.y, rot: spin, scale: pulse, alpha: 1 },
          { x: p1.x, y: p1.y, rot: spin, scale: pulse, alpha: 1 },
          { x: p2.x, y: p2.y, rot: spin, scale: pulse, alpha: 1 },
        ],
        lockFlash: 0,
        orbitAlpha: 0.26 * (1 - u * 0.35),
      };
    }
    // Snap into trapezoid
    const u = clamp01((p - 0.58) / 0.32);
    const e = easeOutBack(u, 1.05);
    const rotBase = (Math.PI * 2) / 3;
    // Map current slot occupants neatly to closest trapezoid roles:
    // tri 1 is at slots[0] (top) -> target[0] (top upright)
    // tri 2 is at slots[1] (bottom-left) -> target[1] (bottom-left upright)
    // tri 0 is at slots[2] (bottom-right) -> target[2] (center-right inverted!)
    const flashRaw = p > 0.84 ? 1 - Math.abs(p - 0.9) / 0.09 : 0;
    return {
      triangles: [
        {
          x: lerp(slots[2].x, targets[2].x, e),
          y: lerp(slots[2].y, targets[2].y, e),
          rot: lerp(rotBase, targets[2].rot, easeInOutCubic(u)),
          scale: lerp(0.78, SEAM_SCALE, easeOutQuart(u)),
          alpha: 1,
        },
        {
          x: lerp(slots[0].x, targets[0].x, e),
          y: lerp(slots[0].y, targets[0].y, e),
          rot: lerp(rotBase, 0, easeInOutCubic(u)),
          scale: lerp(0.78, SEAM_SCALE, easeOutQuart(u)),
          alpha: 1,
        },
        {
          x: lerp(slots[1].x, targets[1].x, e),
          y: lerp(slots[1].y, targets[1].y, e),
          rot: lerp(rotBase, 0, easeInOutCubic(u)),
          scale: lerp(0.78, SEAM_SCALE, easeOutQuart(u)),
          alpha: 1,
        },
      ],
      lockFlash: clamp01(flashRaw),
      orbitAlpha: Math.max(0, 0.18 * (1 - u * 1.6)),
    };
  }

  // Full 2-cycle cinematic intro dance (initial page load)
  if (p < 0.15) {
    // Phase A: Staggered spawn into 1-top, 2-bottom pyramid
    const raw = p / 0.15;
    const s0 = easeOutBack(clamp01(raw * 1.25), 1.4);
    const s1 = easeOutBack(clamp01((raw - 0.14) * 1.3), 1.4);
    const s2 = easeOutBack(clamp01((raw - 0.24) * 1.35), 1.4);
    return {
      triangles: [
        { x: slots[0].x, y: slots[0].y - (1 - s0) * side * 0.45, rot: 0, scale: 0.78 * s0, alpha: clamp01(raw * 2.2) },
        { x: slots[1].x - (1 - s1) * side * 0.35, y: slots[1].y + (1 - s1) * side * 0.25, rot: 0, scale: 0.78 * s1, alpha: clamp01((raw - 0.12) * 2.4) },
        { x: slots[2].x + (1 - s2) * side * 0.35, y: slots[2].y + (1 - s2) * side * 0.25, rot: 0, scale: 0.78 * s2, alpha: clamp01((raw - 0.22) * 2.4) },
      ],
      lockFlash: 0,
      orbitAlpha: raw * 0.24,
    };
  }

  if (p < 0.44) {
    // Phase B: First graceful orbital swap (top -> right, right -> left, left -> top)
    const u = easeInOutQuint((p - 0.15) / 0.29);
    const p0 = arcPoint(slots[0], slots[2], u, 0.34);
    const p1 = arcPoint(slots[1], slots[0], u, 0.34);
    const p2 = arcPoint(slots[2], slots[1], u, 0.34);
    const spin = u * ((Math.PI * 2) / 3);
    const breathe = 0.78 + Math.sin(u * Math.PI) * 0.13;
    return {
      triangles: [
        { x: p0.x, y: p0.y, rot: spin, scale: breathe, alpha: 1 },
        { x: p1.x, y: p1.y, rot: spin, scale: breathe, alpha: 1 },
        { x: p2.x, y: p2.y, rot: spin, scale: breathe, alpha: 1 },
      ],
      lockFlash: 0,
      orbitAlpha: 0.24 + Math.sin(u * Math.PI) * 0.18,
    };
  }

  if (p < 0.72) {
    // Phase C: Dynamic second swap (bottom two cross over, top dips & spins!)
    const u = easeInOutQuint((p - 0.44) / 0.28);
    // Starting from: tri0@slots[2], tri1@slots[0], tri2@slots[1]
    // Swap clockwise again: tri0 -> slots[1], tri1 -> slots[2], tri2 -> slots[0]
    const p0 = arcPoint(slots[2], slots[1], u, 0.32);
    const p1 = arcPoint(slots[0], slots[2], u, 0.32);
    const p2 = arcPoint(slots[1], slots[0], u, 0.32);
    const baseRot = (Math.PI * 2) / 3;
    const extraSpin = u * ((Math.PI * 4) / 3); // ends at full 2*PI = 0
    const squeeze = 0.78 - Math.sin(u * Math.PI) * 0.08 + u * 0.06;
    return {
      triangles: [
        { x: p0.x, y: p0.y, rot: baseRot + extraSpin, scale: squeeze, alpha: 1 },
        { x: p1.x, y: p1.y, rot: baseRot + extraSpin, scale: squeeze, alpha: 1 },
        { x: p2.x, y: p2.y, rot: baseRot + extraSpin, scale: squeeze, alpha: 1 },
      ],
      lockFlash: 0,
      orbitAlpha: 0.28 + Math.sin(u * Math.PI) * 0.15,
    };
  }

  // Phase D: Magnetic lock into the iconic 3-triangle VANIA trapezoid!
  // Occupants at p=0.72: tri2 @ slots[0] (top), tri0 @ slots[1] (bottom-left), tri1 @ slots[2] (bottom-right)
  const u = clamp01((p - 0.72) / 0.22);
  const posEase = easeOutBack(u, 1.12);
  const rotEase = easeInOutCubic(u);
  const scaleEase = easeOutQuart(u);

  const lockPeak = 0.92;
  const flash = p > 0.87 ? Math.max(0, 1 - Math.abs(p - lockPeak) / 0.08) : 0;

  return {
    triangles: [
      {
        // tri0: bottom-left slot -> bottom-left upright target[1]
        x: lerp(slots[1].x, targets[1].x, posEase),
        y: lerp(slots[1].y, targets[1].y, posEase),
        rot: 0,
        scale: lerp(0.84, SEAM_SCALE, scaleEase),
        alpha: 1,
      },
      {
        // tri1: bottom-right slot -> flips 180° into inverted center-right target[2]!
        x: lerp(slots[2].x, targets[2].x, posEase),
        y: lerp(slots[2].y, targets[2].y, posEase),
        rot: lerp(0, Math.PI, rotEase),
        scale: lerp(0.84, SEAM_SCALE, scaleEase),
        alpha: 1,
      },
      {
        // tri2: top slot -> top upright target[0]
        x: lerp(slots[0].x, targets[0].x, posEase),
        y: lerp(slots[0].y, targets[0].y, posEase),
        rot: 0,
        scale: lerp(0.84, SEAM_SCALE, scaleEase),
        alpha: 1,
      },
    ],
    lockFlash: clamp01(flash),
    orbitAlpha: Math.max(0, 0.24 * (1 - u * 1.5)),
  };
}

/**
 * Draws the subtle geometric lock-in shockwave ring & seam sheen when the 3 triangles assemble.
 */
export function drawLockPulse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  side: number,
  intensity: number
): void {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.translate(cx, cy);

  const radius = side * (1.05 + (1 - intensity) * 0.95);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255, 255, 255, ${intensity * 0.34})`;
  ctx.lineWidth = Math.max(1, side * 0.025 * intensity);
  ctx.stroke();

  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, side * 1.8);
  grad.addColorStop(0, `rgba(255, 255, 255, ${intensity * 0.16})`);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, side * 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Computes the horizontal shift needed so `[Trapezoid Mark] + gap + [VANIA]` sits optically centered at x = 0.
 */
export function getCenteredLockupMarkOffset(markSide: number): number {
  const markW = markSide * 1.5;
  const gap = markSide * 0.62;
  const metrics = getVaniaWordmarkMetrics(markSide);
  const totalW = markW + gap + metrics.totalWidth;
  // Mark center relative to totalW/2 centered at 0:
  return -totalW * 0.5 + markW * 0.5;
}
