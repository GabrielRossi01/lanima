/**
 * Handwriting for the notebook capture (scene 5): each letter as single strokes, in "x-height"
 * units (baseline y = 0, x-height at y = −1, ascenders at −1.6), drawn for this video. A slight
 * slant and pen pressure that swells along each stroke make it read as handwriting; the app's own
 * pen draws every stroke.
 */

type Pt = [number, number];
type Glyph = { width: number; strokes: Pt[][] };

const arc = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number,
  n = 18,
): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy - ry * Math.sin(a)];
  });

const line = (a: Pt, b: Pt, n = 8): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => [
    a[0] + ((b[0] - a[0]) * i) / n,
    a[1] + ((b[1] - a[1]) * i) / n,
  ]);

/** A cubic Bézier, sampled. */
const curve = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, n = 20): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [
      u * u * u * p0[0] +
        3 * u * u * t * p1[0] +
        3 * u * t * t * p2[0] +
        t * t * t * p3[0],
      u * u * u * p0[1] +
        3 * u * u * t * p1[1] +
        3 * u * t * t * p2[1] +
        t * t * t * p3[1],
    ];
  });

const sCurve = (h: number, w: number): Pt[] => [
  ...curve(
    [w, -0.88 * h],
    [w * 0.2, -1.12 * h],
    [-w * 0.15, -0.62 * h],
    [w * 0.5, -0.5 * h],
  ),
  ...curve(
    [w * 0.5, -0.5 * h],
    [w * 1.15, -0.38 * h],
    [w * 0.8, h * 0.12],
    [0, -0.1 * h],
  ).slice(1),
];

const bowl = (cx: number): Pt[] => arc(cx, -0.5, 0.34, 0.5, 15, 375, 26);

const GLYPHS: Record<string, Glyph> = {
  a: { width: 0.85, strokes: [bowl(0.36), line([0.7, -1], [0.72, 0])] },
  c: { width: 0.72, strokes: [arc(0.36, -0.5, 0.34, 0.5, 40, 320, 22)] },
  e: {
    width: 0.78,
    strokes: [
      [
        ...line([0.04, -0.52], [0.68, -0.52], 6),
        ...arc(0.36, -0.5, 0.33, 0.5, 5, 315, 22).slice(1),
      ],
    ],
  },
  é: {
    width: 0.78,
    strokes: [
      [
        ...line([0.04, -0.52], [0.68, -0.52], 6),
        ...arc(0.36, -0.5, 0.33, 0.5, 5, 315, 22).slice(1),
      ],
      line([0.3, -1.12], [0.52, -1.4], 4),
    ],
  },
  i: {
    width: 0.36,
    strokes: [
      line([0.12, -1], [0.12, 0]),
      line([0.12, -1.34], [0.14, -1.3], 2),
    ],
  },
  k: {
    width: 0.72,
    strokes: [
      line([0.06, -1.6], [0.06, 0], 12),
      [
        ...line([0.6, -1], [0.08, -0.42]),
        ...line([0.2, -0.55], [0.66, 0]).slice(1),
      ],
    ],
  },
  l: { width: 0.36, strokes: [line([0.12, -1.6], [0.14, 0], 12)] },
  m: {
    width: 1.18,
    strokes: [
      line([0.04, -1], [0.04, 0]),
      [
        ...arc(0.29, -0.7, 0.25, 0.3, 180, 0, 10),
        ...line([0.54, -0.7], [0.54, 0]).slice(1),
      ],
      [
        ...arc(0.79, -0.7, 0.25, 0.3, 180, 0, 10),
        ...line([1.04, -0.7], [1.04, 0]).slice(1),
      ],
    ],
  },
  o: { width: 0.8, strokes: [arc(0.38, -0.5, 0.35, 0.5, 90, 450, 28)] },
  q: { width: 0.85, strokes: [bowl(0.36), line([0.7, -1], [0.7, 0.62], 10)] },
  s: { width: 0.66, strokes: [sCurve(1, 0.58)] },
  S: { width: 1.0, strokes: [sCurve(1.6, 0.9)] },
  t: {
    width: 0.6,
    strokes: [
      [
        ...line([0.24, -1.42], [0.24, -0.16], 10),
        ...arc(0.42, -0.18, 0.18, 0.18, 180, 300, 6).slice(1),
      ],
      line([0.02, -1], [0.54, -1], 4),
    ],
  },
  u: {
    width: 0.85,
    strokes: [
      [
        ...line([0.06, -1], [0.06, -0.36], 6),
        ...arc(0.36, -0.36, 0.3, 0.36, 180, 360, 12).slice(1),
        ...line([0.66, -0.36], [0.66, -1], 6).slice(1),
      ],
      line([0.66, -1], [0.68, 0], 6),
    ],
  },
  y: {
    width: 0.8,
    strokes: [
      line([0.04, -1], [0.38, -0.08], 8),
      [
        ...line([0.72, -1], [0.3, 0.3], 10),
        ...arc(0.16, 0.3, 0.16, 0.3, 0, -120, 6).slice(1),
      ],
    ],
  },
  " ": { width: 0.5, strokes: [] },
};

export interface PenStroke {
  /** CSS pixels on the page, with the pen's pressure at each point. */
  points: { x: number; y: number; pressure: number }[];
}

/**
 * The strokes of `text`, starting at (x, y) on the page (the baseline), `size` px of x-height.
 * The pressure rises and falls along each stroke, as a hand does.
 */
export function handwriting(
  text: string,
  x: number,
  y: number,
  size: number,
): PenStroke[] {
  const slant = 0.18;
  const out: PenStroke[] = [];
  let pen = 0;
  for (const char of text) {
    const glyph = GLYPHS[char];
    if (!glyph) throw new Error(`sem desenho para a letra "${char}"`);
    for (const stroke of glyph.strokes) {
      out.push({
        points: stroke.map(([gx, gy], i) => {
          const t = stroke.length > 1 ? i / (stroke.length - 1) : 0;
          return {
            x: x + (pen + gx - gy * slant) * size,
            y: y + gy * size,
            pressure: 0.35 + 0.45 * Math.sin(Math.PI * t),
          };
        }),
      });
    }
    pen += glyph.width + 0.08;
  }
  return out;
}

/** How wide `text` is, in px, at this size. */
export function handwritingWidth(text: string, size: number): number {
  return (
    [...text].reduce((w, c) => w + (GLYPHS[c]?.width ?? 0.5) + 0.08, 0) * size
  );
}
