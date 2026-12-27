export type FishSpriteKind =
  | 'orca'
  | 'clownfish'
  | 'blueTang'
  | 'angelfish'
  | 'neonTetra'
  | 'jellyfish'
  | 'seahorse'
  | 'puffer';

export type SpriteKind =
  | FishSpriteKind
  | 'crab'
  | 'starfish'
  | 'chestClosed'
  | 'chestOpen';

export const SPRITE_DIMENSIONS = {
  orca: { width: 64, height: 28 },
  clownfish: { width: 20, height: 11 },
  blueTang: { width: 20, height: 10 },
  angelfish: { width: 16, height: 16 },
  neonTetra: { width: 12, height: 6 },
  jellyfish: { width: 16, height: 16 },
  seahorse: { width: 16, height: 18 },
  puffer: { width: 20, height: 18 },
  crab: { width: 18, height: 10 },
  starfish: { width: 11, height: 9 },
  chestClosed: { width: 24, height: 16 },
  chestOpen: { width: 24, height: 16 },
} as const satisfies Readonly<
  Record<SpriteKind, { readonly width: number; readonly height: number }>
>;

export interface SpriteAsset {
  readonly width: number;
  readonly height: number;
  readonly frames: ReadonlyArray<readonly [HTMLCanvasElement, HTMLCanvasElement]>;
}

export interface SpriteAtlas extends Record<SpriteKind, SpriteAsset> {}

type PixelPainter = (x: number, y: number, frame: number) => string | null;
type Point = readonly [number, number];
type Palette = Readonly<Record<string, string>>;

const OUTLINE = '#07111b';
const DEEP_NAVY = '#101d2d';
const NAVY_HIGHLIGHT = '#1f354c';
const FIN_DARK = '#0a1522';
const FIN_HIGHLIGHT = '#2c455d';
const WHITE = '#f4faff';
const PALE = '#c7dce9';
const SAND_LIGHT = '#f7e3b2';
const SAND_DARK = '#8c622a';
const GOLD = '#f2c138';
const GOLD_LIGHT = '#fff29c';
const GEM_CYAN = '#38f2c8';

function insideEllipse(
  x: number,
  y: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): boolean {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

function insideRotatedEllipse(
  x: number,
  y: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angle: number,
): boolean {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = x - cx;
  const dy = y - cy;
  const rxPoint = dx * cos + dy * sin;
  const ryPoint = -dx * sin + dy * cos;
  return (rxPoint / rx) ** 2 + (ryPoint / ry) ** 2 <= 1;
}

function insidePolygon(x: number, y: number, points: readonly Point[]): boolean {
  let inside = false;

  for (let index = 0, previous = points.length - 1; index < points.length; previous = index++) {
    const [currentX, currentY] = points[index]!;
    const [previousX, previousY] = points[previous]!;
    const crosses =
      currentY > y !== previousY > y &&
      x < ((previousX - currentX) * (y - currentY)) / (previousY - currentY) + currentX;

    if (crosses) {
      inside = !inside;
    }
  }

  return inside;
}

function insideSpike(
  x: number,
  y: number,
  cx: number,
  cy: number,
  innerRadius: number,
  angle: number,
  length: number,
): boolean {
  const dx = x - cx;
  const dy = y - cy;
  const along = dx * Math.cos(angle) + dy * Math.sin(angle);
  const perpendicular = Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle));
  return along >= innerRadius - 0.6 && along <= innerRadius + length && perpendicular <= 0.72;
}

function isEdge(mask: (x: number, y: number) => boolean, x: number, y: number): boolean {
  return (
    !mask(x - 1, y) ||
    !mask(x + 1, y) ||
    !mask(x, y - 1) ||
    !mask(x, y + 1)
  );
}

function paintPixels(
  doc: Document,
  width: number,
  height: number,
  painter: (x: number, y: number) => string | null,
): HTMLCanvasElement {
  const canvas = doc.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');

  if (!context) {
    return canvas;
  }

  context.imageSmoothingEnabled = false;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const color = painter(x, y);
      if (!color) {
        continue;
      }

      context.fillStyle = color;
      context.fillRect(x, y, 1, 1);
    }
  }

  return canvas;
}

function flipCanvas(
  doc: Document,
  source: HTMLCanvasElement,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = doc.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');

  if (!context) {
    return canvas;
  }

  context.imageSmoothingEnabled = false;
  context.translate(width, 0);
  context.scale(-1, 1);
  context.drawImage(source, 0, 0);
  return canvas;
}

function createAsset(
  doc: Document,
  kind: SpriteKind,
  painter: PixelPainter,
  frameCount = 1,
): SpriteAsset {
  const { width, height } = SPRITE_DIMENSIONS[kind];
  const frames = Array.from({ length: frameCount }, (_, frame) => {
    const right = paintPixels(doc, width, height, (x, y) => painter(x, y, frame));
    const left = flipCanvas(doc, right, width, height);
    return [right, left] as const;
  });

  return {
    width,
    height,
    frames,
  };
}

function matrixPainter(
  rows: readonly string[],
  palette: Palette,
): (x: number, y: number) => string | null {
  return (x, y) => {
    const symbol = rows[y]?.[x];
    if (!symbol || symbol === '.' || symbol === ' ') {
      return null;
    }

    return palette[symbol] ?? null;
  };
}

function createMatrixAsset(
  doc: Document,
  kind: SpriteKind,
  frames: readonly (readonly string[])[],
  palette: Palette,
): SpriteAsset {
  const painters = frames.map((rows) => matrixPainter(rows, palette));
  return createAsset(doc, kind, (x, y, frame) => painters[frame]?.(x, y) ?? null, frames.length);
}

function paintOrca(x: number, y: number): string | null {
  const body = insideEllipse(x, y, 36, 14, 24, 10);
  const snout = insidePolygon(x, y, [
    [50, 11],
    [62, 14],
    [62, 18],
    [53, 20],
  ]);
  const dorsal = insidePolygon(x, y, [
    [25, 10],
    [30, 2],
    [34, 1],
    [39, 10],
  ]);
  const pectoral = insidePolygon(x, y, [
    [32, 17],
    [39, 18],
    [45, 25],
    [38, 24],
    [31, 20],
  ]);
  const upperTail = insidePolygon(x, y, [
    [0, 7],
    [4, 5],
    [11, 11],
    [15, 13],
    [11, 16],
    [5, 14],
  ]);
  const lowerTail = insidePolygon(x, y, [
    [0, 21],
    [4, 23],
    [10, 18],
    [15, 16],
    [11, 14],
    [5, 17],
  ]);
  const tailStock = insideEllipse(x, y, 14, 14.5, 6.2, 4.2);
  const silhouette = (px: number, py: number): boolean =>
    insideEllipse(px, py, 36, 14, 24, 10) ||
    insidePolygon(px, py, [
      [50, 11],
      [62, 14],
      [62, 18],
      [53, 20],
    ]) ||
    insidePolygon(px, py, [
      [25, 10],
      [30, 2],
      [34, 1],
      [39, 10],
    ]) ||
    insidePolygon(px, py, [
      [32, 17],
      [39, 18],
      [45, 25],
      [38, 24],
      [31, 20],
    ]) ||
    insidePolygon(px, py, [
      [0, 7],
      [4, 5],
      [11, 11],
      [15, 13],
      [11, 16],
      [5, 14],
    ]) ||
    insidePolygon(px, py, [
      [0, 21],
      [4, 23],
      [10, 18],
      [15, 16],
      [11, 14],
      [5, 17],
    ]) ||
    insideEllipse(px, py, 14, 14.5, 6.2, 4.2);

  if (!silhouette(x, y)) {
    return null;
  }

  if (isEdge(silhouette, x, y)) {
    return '#050c14';
  }

  if (pectoral) {
    if (x <= 35 || y <= 19) {
      return FIN_HIGHLIGHT;
    }
    return FIN_DARK;
  }

  if (dorsal) {
    return y <= 5 ? FIN_HIGHLIGHT : FIN_DARK;
  }

  if (upperTail || lowerTail || tailStock) {
    if ((lowerTail || tailStock) && y >= 18 && x <= 10) {
      return PALE;
    }
    if (upperTail && y <= 8 && x >= 3) {
      return FIN_HIGHLIGHT;
    }
    return DEEP_NAVY;
  }

  const belly = insideEllipse(x, y, 38, 20, 16, 4.4);
  const eyePatch = insideRotatedEllipse(x, y, 51, 11, 5.2, 2.9, -0.12);
  const saddle = insideEllipse(x, y, 28, 11.5, 4.5, 2.2);

  if (eyePatch) {
    if (x >= 53 && x <= 54 && y === 11) {
      return '#07111b';
    }
    return WHITE;
  }

  if (belly) {
    if (y >= 23 || (x >= 51 && y >= 21)) {
      return PALE;
    }
    return WHITE;
  }

  if (saddle) {
    return '#334b63';
  }

  if (body || snout) {
    if (x >= 58 && y === 18) {
      return '#03080e';
    }
    if (y <= 9) {
      return NAVY_HIGHLIGHT;
    }
    if (y >= 22) {
      return '#0b1623';
    }
    return DEEP_NAVY;
  }

  return DEEP_NAVY;
}

function paintClownfish(x: number, y: number, frame: number): string | null {
  const body = insideEllipse(x, y, 12, 5.5, 6.5, 4);
  const tail = insidePolygon(
    x,
    y,
    frame === 0
      ? [
          [1, 2],
          [7.5, 4],
          [7.5, 7],
          [1, 9],
          [3.5, 5.5],
        ]
      : [
          [1, 2.5],
          [7.5, 4.2],
          [7.5, 6.8],
          [1, 8.5],
          [3.5, 5.5],
        ],
  );
  const dorsal = insidePolygon(x, y, [
    [9, 2.5],
    [11.5, 0.5],
    [14, 2.5],
  ]);
  const pelvic = insidePolygon(x, y, [
    [11, 8],
    [13.5, 10.5],
    [15.5, 8],
  ]);
  const mask = (px: number, py: number): boolean =>
    insideEllipse(px, py, 12, 5.5, 6.5, 4) ||
    insidePolygon(
      px,
      py,
      frame === 0
        ? [
            [1, 2],
            [7.5, 4],
            [7.5, 7],
            [1, 9],
            [3.5, 5.5],
          ]
        : [
            [1, 2.5],
            [7.5, 4.2],
            [7.5, 6.8],
            [1, 8.5],
            [3.5, 5.5],
          ],
    ) ||
    insidePolygon(px, py, [
      [9, 2.5],
      [11.5, 0.5],
      [14, 2.5],
    ]) ||
    insidePolygon(px, py, [
      [11, 8],
      [13.5, 10.5],
      [15.5, 8],
    ]);

  if (!mask(x, y)) {
    return null;
  }

  if (isEdge(mask, x, y)) {
    return '#151a24';
  }

  if (tail && x <= 7) {
    return y <= 3 ? '#ff9b4f' : '#ef5a17';
  }

  if (body && (x === 9 || x === 10 || x === 14 || x === 15)) {
    return y >= 7 ? PALE : '#f7fbff';
  }

  if (body && (x === 8 || x === 11 || x === 13 || x === 16)) {
    return '#151a24';
  }

  if (body && x === 16 && y === 4) {
    return WHITE;
  }

  if (body && x >= 17 && x <= 18 && y >= 4 && y <= 5) {
    return '#111821';
  }

  if (body && x >= 11 && x <= 13 && y >= 7 && y <= 8) {
    return '#c84816';
  }

  if ((tail && !body) || dorsal || pelvic) {
    return y <= 3 ? '#ff9b4f' : '#ef5a17';
  }

  if (y <= 3) {
    return '#ff9b4f';
  }

  if (y >= 8) {
    return '#d94812';
  }

  return '#ff6a1a';
}

function paintBlueTang(x: number, y: number, frame: number): string | null {
  const body = insideEllipse(x, y, 12, 5, 6.4, 3.7);
  const tail = insidePolygon(
    x,
    y,
    frame === 0
      ? [
          [1, 2],
          [7.5, 3.6],
          [7.5, 6.4],
          [1, 8],
          [3.5, 5],
        ]
      : [
          [1, 2.7],
          [7.5, 4],
          [7.5, 6],
          [1, 7.3],
          [3.5, 5],
        ],
  );
  const topFin = insidePolygon(x, y, [
    [8, 2.5],
    [12, 0.5],
    [16, 2.5],
  ]);
  const bottomFin = insidePolygon(x, y, [
    [10, 7.5],
    [13, 9.5],
    [16, 7.5],
  ]);
  const mask = (px: number, py: number): boolean =>
    insideEllipse(px, py, 12, 5, 6.4, 3.7) ||
    insidePolygon(
      px,
      py,
      frame === 0
        ? [
            [1, 2],
            [7.5, 3.6],
            [7.5, 6.4],
            [1, 8],
            [3.5, 5],
          ]
        : [
            [1, 2.7],
            [7.5, 4],
            [7.5, 6],
            [1, 7.3],
            [3.5, 5],
          ],
    ) ||
    insidePolygon(px, py, [
      [8, 2.5],
      [12, 0.5],
      [16, 2.5],
    ]) ||
    insidePolygon(px, py, [
      [10, 7.5],
      [13, 9.5],
      [16, 7.5],
    ]);

  if (!mask(x, y)) {
    return null;
  }

  if (isEdge(mask, x, y)) {
    return '#080d16';
  }

  if (tail && x <= 7) {
    return y <= 2 ? GOLD_LIGHT : '#dba91e';
  }

  if (topFin || bottomFin) {
    return '#1248a6';
  }

  if (body && x >= 11 && x <= 15 && y >= 4 && y <= 6) {
    return '#0b1838';
  }

  if (body && x >= 15 && x <= 16 && y >= 3 && y <= 4) {
    return WHITE;
  }

  if (body && x === 17 && y === 4) {
    return '#050a12';
  }

  if (body && y <= 2) {
    return '#4ea0ff';
  }

  if (body && y >= 7) {
    return '#1248a6';
  }

  return '#1a68e8';
}

function paintAngelfish(x: number, y: number, frame: number): string | null {
  const body = insideEllipse(x, y, 9, 8, 4.8, 6.2);
  const topFin = insidePolygon(x, y, [
    [5, 7],
    [8, 0],
    [11, 1],
    [12, 8],
  ]);
  const bottomFin = insidePolygon(x, y, [
    [5, 9],
    [9, 15],
    [12, 14],
    [12, 8],
  ]);
  const tail = insidePolygon(
    x,
    y,
    frame === 0
      ? [
          [0, 8],
          [6.5, 5.2],
          [6.5, 11],
        ]
      : [
          [0, 9],
          [6.5, 5.5],
          [6.5, 10.5],
        ],
  );
  const mask = (px: number, py: number): boolean =>
    insideEllipse(px, py, 9, 8, 4.8, 6.2) ||
    insidePolygon(px, py, [
      [5, 7],
      [8, 0],
      [11, 1],
      [12, 8],
    ]) ||
    insidePolygon(px, py, [
      [5, 9],
      [9, 15],
      [12, 14],
      [12, 8],
    ]) ||
    insidePolygon(
      px,
      py,
      frame === 0
        ? [
            [0, 8],
            [6.5, 5.2],
            [6.5, 11],
          ]
        : [
            [0, 9],
            [6.5, 5.5],
            [6.5, 10.5],
          ],
    );

  if (!mask(x, y)) {
    return null;
  }

  if (isEdge(mask, x, y)) {
    return '#1c2433';
  }

  if (body && (x === 7 || x === 10)) {
    return '#1c2433';
  }

  if (body && x >= 10 && x <= 11 && y >= 6 && y <= 7) {
    return WHITE;
  }

  if (body && x === 12 && y === 7) {
    return '#111821';
  }

  if (tail && x <= 6) {
    return y <= 7 ? GOLD_LIGHT : '#dba91e';
  }

  if (topFin || bottomFin) {
    return '#e6ad2e';
  }

  if (y <= 5) {
    return GOLD_LIGHT;
  }

  if (y >= 11) {
    return '#c79324';
  }

  return '#f5c542';
}

function paintNeonTetra(x: number, y: number, frame: number): string | null {
  const body = insideEllipse(x, y, 8, 2.5, 3.6, 2);
  const tail = insidePolygon(
    x,
    y,
    frame === 0
      ? [
          [0, 2.5],
          [7, 1.5],
          [7, 3.5],
        ]
      : [
          [0, 2.5],
          [7, 2],
          [7, 3],
        ],
  );
  const topFin = insidePolygon(x, y, [
    [6, 1.2],
    [8, 0],
    [10, 1.2],
  ]);
  const mask = (px: number, py: number): boolean =>
    insideEllipse(px, py, 8, 2.5, 3.6, 2) ||
    insidePolygon(
      px,
      py,
      frame === 0
        ? [
            [0, 2.5],
            [7, 1.5],
            [7, 3.5],
          ]
        : [
            [0, 2.5],
            [7, 2],
            [7, 3],
          ],
    ) ||
    insidePolygon(px, py, [
      [6, 1.2],
      [8, 0],
      [10, 1.2],
    ]);

  if (!mask(x, y)) {
    return null;
  }

  if (isEdge(mask, x, y)) {
    return '#081018';
  }

  if (topFin) {
    return '#42f5ff';
  }

  if (tail && x <= 6) {
    return y >= 3 ? '#ff335c' : '#ff7b88';
  }

  if (body && x >= 9 && x <= 10 && y === 2) {
    return WHITE;
  }

  if (body && x === 11 && y === 2) {
    return '#081018';
  }

  if (y <= 2) {
    return '#42f5ff';
  }

  if (y === 3) {
    return x >= 7 ? '#ff335c' : '#dbe9f5';
  }

  return '#ff335c';
}

function paintJellyfish(x: number, y: number, frame: number): string | null {
  const rx = frame === 0 ? 6.2 : 5.8;
  const ry = frame === 0 ? 5.5 : 6.1;
  const dome = y <= 7 && insideEllipse(x, y, 8, 6.5, rx, ry);
  const rim = y === 7 || (y === 8 && x >= 2 && x <= 13 && (x + frame) % 4 !== 0);
  const domeMask = (px: number, py: number): boolean =>
    py <= 7 && insideEllipse(px, py, 8, 6.5, rx, ry);

  if (dome || rim) {
    if (dome && isEdge(domeMask, x, y)) {
      return '#8f46bd';
    }

    if (insideEllipse(x, y, 6, 4.2, 2.6, 2.2)) {
      return '#ffd6ff';
    }

    if (y >= 6 || rim) {
      return '#b652e8';
    }

    return '#e586ff';
  }

  const bases = [3, 6, 9, 12] as const;
  const lengths = [7, 5, 6, 4] as const;

  for (let index = 0; index < bases.length; index += 1) {
    const baseX = bases[index]!;
    const length = lengths[index]!;
    const wave = Math.round(
      Math.sin((y - 8) * 0.85 + index * 1.35 + frame * Math.PI) * 1.2,
    );
    if (y >= 8 && y < 8 + length && x === baseX + wave) {
      return index % 2 === 0 ? 'rgba(244, 134, 255, 0.88)' : 'rgba(255, 214, 255, 0.84)';
    }
  }

  return null;
}

const SEAHORSE_PALETTE: Palette = {
  K: '#3a2510',
  Y: '#f0a63a',
  L: '#ffd778',
  D: '#b56c1b',
  E: '#140e08',
  W: '#fff8e1',
};

const SEAHORSE_FRAMES = [
  [
    '.........KKK....',
    '........KLLYK...',
    '.......KLYYYYK..',
    '.......KYYYEKKKK',
    '.......KYYYYYKK.',
    '........KYYYK...',
    '.......KLYYK....',
    '......KLYYYK....',
    '.....KLYYYYK....',
    '.....KLYYYYK....',
    '.....KLYYYYK....',
    '.....KYYYYYK....',
    '......KYYYYK....',
    '.......KYYYK....',
    '........KYYYYK..',
    '.........KYYYYK.',
    '........KYYYYK..',
    '.........KKK....',
  ],
  [
    '.........KKK....',
    '........KLLYK...',
    '.......KLYYYYK..',
    '.......KYYYEKKKK',
    '.......KYYYYYKK.',
    '........KYYYK...',
    '.......KLYYK....',
    '......KLYYYK....',
    '.....KLYYYYK....',
    '.....KLYYYYK....',
    '.....KLYYYYK....',
    '.....KYYYYYK....',
    '......KYYYYK....',
    '.......KYYYK....',
    '.........KYYYYK.',
    '..........KYYYYK',
    '.........KYYYYK.',
    '..........KKK...',
  ],
] as const;

function paintPuffer(x: number, y: number, frame: number): string | null {
  const puffed = frame === 1;
  const cx = 10;
  const cy = 9;
  const rx = puffed ? 7.2 : 5.6;
  const ry = puffed ? 6.5 : 5;
  const body = insideEllipse(x, y, cx, cy, rx, ry);
  const tail = insidePolygon(x, y, [
    [1, 6],
    [5, 7],
    [5, 11],
    [1, 12],
  ]);
  const topFin = insidePolygon(x, y, [
    [7, 4],
    [10, 2],
    [13, 4],
  ]);
  const bottomFin = insidePolygon(x, y, [
    [8, 14],
    [11, 16],
    [14, 14],
  ]);
  const spikeRadius = puffed ? 7.2 : 5.6;
  const spikeLength = puffed ? 2.4 : 1.2;
  const spikeAngles = Array.from({ length: 8 }, (_, index) => (index * Math.PI) / 4);
  const spikeMask = (px: number, py: number): boolean =>
    spikeAngles.some((angle) =>
      insideSpike(px, py, cx, cy, spikeRadius, angle, spikeLength),
    );
  const mask = (px: number, py: number): boolean =>
    insideEllipse(px, py, cx, cy, rx, ry) ||
    insidePolygon(px, py, [
      [1, 6],
      [5, 7],
      [5, 11],
      [1, 12],
    ]) ||
    insidePolygon(px, py, [
      [7, 4],
      [10, 2],
      [13, 4],
    ]) ||
    insidePolygon(px, py, [
      [8, 14],
      [11, 16],
      [14, 14],
    ]) ||
    spikeMask(px, py);

  if (!mask(x, y)) {
    return null;
  }

  if (isEdge(mask, x, y)) {
    return '#1c2433';
  }

  if (spikeMask(x, y) && !body) {
    return '#fff0a8';
  }

  if (tail || topFin || bottomFin) {
    return '#d99c27';
  }

  if (body && insideEllipse(x, y, cx + 1, cy + 2.5, rx * 0.72, ry * 0.45)) {
    return y >= cy + 4 ? PALE : '#fff8e1';
  }

  const frontX = Math.round(cx + rx - 2);
  if (body && x >= frontX - 1 && x <= frontX + 1 && y >= cy - 2 && y <= cy - 1) {
    return WHITE;
  }

  if (body && x === frontX + 2 && y === cy - 2) {
    return '#111821';
  }

  if (body && x >= frontX && y === cy + 2) {
    return '#1c2433';
  }

  if (body && (x + y * 2) % 9 === 0) {
    return '#d99c27';
  }

  if (y <= 6) {
    return GOLD_LIGHT;
  }

  return GOLD;
}

const CRAB_PALETTE: Palette = {
  K: '#190b0c',
  R: '#e64539',
  L: '#ff7866',
  D: '#9e241c',
  W: '#fff7ec',
  E: '#1b0d0e',
};

const CRAB_FRAMES = [
  [
    '.KK............KK.',
    'KLRK..........KRLK',
    'KRRK...KKKK...KRRK',
    '.KRRK.KRRRRK.KRRK.',
    '..KRRKRRRRRRKRRK..',
    '...KKRRRRRRRRKK...',
    '..KRRWWERRWWERRK..',
    '.KKRRRRRRRRRRRRKK.',
    'K..K.KK..KK.K..K..',
    '..K..K..K..K..K...',
  ],
  [
    '..KK..........KK..',
    '.KLRK........KRLK.',
    'KRRK...KKKK...KRRK',
    'KRRK..KRRRRK..KRRK',
    '.KRRKRRRRRRRRKRRK.',
    '..KKRRRRRRRRRRKK..',
    '.KRRWWERRWWERRRK..',
    'KKRRRRRRRRRRRRRRKK',
    '.K.K.KK..KK.K.K...',
    '..K..K..K..K..K...',
  ],
] as const;

const STARFISH_PALETTE: Palette = {
  R: '#ff725e',
  L: '#ffc0b2',
  D: '#c64b42',
};

const STARFISH_FRAME = [
  '.....L.....',
  '.....R.....',
  '..R..R..R..',
  '...RRRRR...',
  '.LRRRRRRRL.',
  '...RRRRR...',
  '..R..R..R..',
  '.....R.....',
  '.....D.....',
] as const;

function paintChestBody(x: number, y: number): string | null {
  if (y < 8 || y > 14 || x < 3 || x > 20) {
    return null;
  }

  if (x === 3 || x === 20 || y === 14) {
    return '#24160b';
  }

  if ((x >= 6 && x <= 7) || (x >= 17 && x <= 18)) {
    return x === 6 || x === 17 ? GOLD_LIGHT : GOLD;
  }

  if (y === 8) {
    return GOLD;
  }

  if (y === 12 && x >= 8 && x <= 15) {
    return '#c48a2c';
  }

  if (x === 11 || x === 12) {
    if (y >= 9 && y <= 11) {
      return x === 11 && y === 10 ? '#24160b' : GOLD_LIGHT;
    }
  }

  if (y === 13) {
    return '#5a3217';
  }

  if (x <= 5) {
    return '#b97836';
  }

  return '#8d5427';
}

function paintChestClosed(x: number, y: number): string | null {
  const lid = (px: number, py: number): boolean => {
    if (py === 3) return px >= 8 && px <= 15;
    if (py === 4) return px >= 6 && px <= 17;
    if (py === 5) return px >= 4 && px <= 19;
    if (py === 6 || py === 7) return px >= 3 && px <= 20;
    return false;
  };
  const mask = (px: number, py: number): boolean =>
    lid(px, py) || (py >= 8 && py <= 14 && px >= 3 && px <= 20);

  if (!mask(x, y)) {
    return null;
  }

  if (isEdge(mask, x, y)) {
    return '#24160b';
  }

  if (y >= 8) {
    return paintChestBody(x, y);
  }

  if ((x >= 6 && x <= 7) || (x >= 17 && x <= 18)) {
    return x === 6 || x === 17 ? GOLD_LIGHT : GOLD;
  }

  if (y <= 4) {
    return SAND_LIGHT;
  }

  if (y === 5) {
    return '#b97836';
  }

  return '#7b4b22';
}

function paintChestOpen(x: number, y: number): string | null {
  const lid = (px: number, py: number): boolean => {
    if (py === 1) return px >= 8 && px <= 15;
    if (py === 2) return px >= 6 && px <= 17;
    if (py === 3 || py === 4) return px >= 4 && px <= 19;
    if (py === 5) return px >= 5 && px <= 18;
    if (py === 6) return px >= 6 && px <= 17;
    return false;
  };
  const cavity = y === 7 && x >= 4 && x <= 19;
  const mask = (px: number, py: number): boolean =>
    lid(px, py) || (py === 7 && px >= 4 && px <= 19) || (py >= 8 && py <= 14 && px >= 3 && px <= 20);

  if (!mask(x, y)) {
    return null;
  }

  if (isEdge(mask, x, y)) {
    return '#24160b';
  }

  if (y >= 8) {
    return paintChestBody(x, y);
  }

  if (cavity) {
    if (x >= 11 && x <= 13) {
      return x === 12 ? GEM_CYAN : GOLD_LIGHT;
    }
    return x % 3 === 0 ? '#5a3217' : GOLD;
  }

  if (y === 6) {
    return '#4a2a12';
  }

  if ((x >= 6 && x <= 7) || (x >= 17 && x <= 18)) {
    return x === 6 || x === 17 ? GOLD_LIGHT : GOLD;
  }

  if (y <= 3) {
    return SAND_LIGHT;
  }

  return '#a8652f';
}

export function createSpriteAtlas(doc?: Document): SpriteAtlas {
  const ownerDocument = doc ?? globalThis.document;
  if (!ownerDocument) {
    throw new Error('[web-effect] createSpriteAtlas() requires a DOM document.');
  }

  return {
    orca: createAsset(ownerDocument, 'orca', (x, y) => paintOrca(x, y)),
    clownfish: createAsset(ownerDocument, 'clownfish', paintClownfish, 2),
    blueTang: createAsset(ownerDocument, 'blueTang', paintBlueTang, 2),
    angelfish: createAsset(ownerDocument, 'angelfish', paintAngelfish, 2),
    neonTetra: createAsset(ownerDocument, 'neonTetra', paintNeonTetra, 2),
    jellyfish: createAsset(ownerDocument, 'jellyfish', paintJellyfish, 2),
    seahorse: createMatrixAsset(
      ownerDocument,
      'seahorse',
      SEAHORSE_FRAMES,
      SEAHORSE_PALETTE,
    ),
    puffer: createAsset(ownerDocument, 'puffer', paintPuffer, 2),
    crab: createMatrixAsset(ownerDocument, 'crab', CRAB_FRAMES, CRAB_PALETTE),
    starfish: createMatrixAsset(
      ownerDocument,
      'starfish',
      [STARFISH_FRAME],
      STARFISH_PALETTE,
    ),
    chestClosed: createAsset(ownerDocument, 'chestClosed', (x, y) => paintChestClosed(x, y)),
    chestOpen: createAsset(ownerDocument, 'chestOpen', (x, y) => paintChestOpen(x, y)),
  };
}
