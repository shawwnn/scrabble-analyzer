export type PixelImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

export type Rectangle = { left: number; top: number; width: number; height: number };

export type LocatedGeometry = {
  board: Rectangle;
  rackSlots: Rectangle[];
  cellWidth: number;
  cellHeight: number;
  evidence: { redRowBands: Rectangle[]; redColumnBands: Rectangle[]; rackBand: Rectangle };
};

export class GeometryError extends Error {
  readonly code: "board-not-found" | "rack-not-found" | "invalid-grid";

  constructor(code: "board-not-found" | "rack-not-found" | "invalid-grid", message: string) {
    super(message);
    this.code = code;
  }
}

type Run = { start: number; end: number };

function grouped(indices: number[], maxGap: number): Run[] {
  const runs: Run[] = [];
  for (const value of indices) {
    const last = runs[runs.length - 1];
    if (!last || value - last.end > maxGap + 1) runs.push({ start: value, end: value });
    else last.end = value;
  }
  return runs;
}

function center(run: Run): number { return (run.start + run.end) / 2; }
function size(run: Run): number { return run.end - run.start + 1; }

function rgb(image: PixelImage, x: number, y: number): [number, number, number] {
  const offset = (y * image.width + x) * 4;
  return [image.data[offset], image.data[offset + 1], image.data[offset + 2]];
}

function isTripleWord(r: number, g: number, b: number): boolean {
  return r >= 130 && r <= 230 && g < 110 && b >= 45 && b < 135 && r - g >= 60;
}

function isRackTile(r: number, g: number, b: number): boolean {
  return r > 225 && g > 200 && b < 220 && r - b > 30 && g - b > 15;
}

function redRows(image: PixelImage): Run[] {
  const { width, height } = image;
  const zones: Array<[number, number]> = [
    [0, Math.floor(width * 0.18)],
    [Math.floor(width * 0.4), Math.floor(width * 0.6)],
    [Math.floor(width * 0.82), width],
  ];
  const hits: number[] = [];
  for (let y = Math.floor(height * 0.25); y < Math.floor(height * 0.9); y++) {
    const counts = zones.map(([from, to]) => {
      let count = 0;
      for (let x = from; x < to; x++) {
        if (isTripleWord(...rgb(image, x, y))) count++;
      }
      return count;
    });
    const minimum = Math.max(8, Math.floor(width * 0.02));
    if (counts[0] >= minimum || counts[2] >= minimum) hits.push(y);
  }
  return grouped(hits, 5).filter((run) => size(run) >= width * 0.025 && size(run) <= width * 0.11);
}

function redColumns(image: PixelImage, top: Run, bottom: Run): Run[] {
  const hits: number[] = [];
  const bandRows = size(top) + size(bottom);
  for (let x = 0; x < image.width; x++) {
    let count = 0;
    for (let y = top.start; y <= top.end; y++) if (isTripleWord(...rgb(image, x, y))) count++;
    for (let y = bottom.start; y <= bottom.end; y++) if (isTripleWord(...rgb(image, x, y))) count++;
    if (count >= Math.max(8, Math.floor(bandRows * 0.4))) hits.push(x);
  }
  return grouped(hits, 2).filter((run) => size(run) >= image.width * 0.025);
}

function locateBoard(image: PixelImage): {
  board: Rectangle; cellWidth: number; cellHeight: number; rows: Run[]; columns: Run[];
} {
  const rows = redRows(image);
  for (let first = 0; first < rows.length; first++) {
    for (let last = rows.length - 1; last > first; last--) {
      const top = rows[first];
      const bottom = rows[last];
      const vertical = center(bottom) - center(top);
      if (vertical < image.width * 0.55 || vertical > image.width * 1.2) continue;
      const columns = redColumns(image, top, bottom);
      if (columns.length < 2 || columns.length > 3) continue;
      const left = center(columns[0]);
      const right = center(columns[columns.length - 1]);
      const horizontal = right - left;
      const cellWidth = horizontal / 14;
      const cellHeight = vertical / 14;
      const middleError = columns.length === 3 ? Math.abs(center(columns[1]) - (left + right) / 2) : 0;
      if (cellWidth < 12 || cellHeight < 12 || Math.abs(cellWidth / cellHeight - 1) > 0.12 || middleError > cellWidth * 0.4) {
        continue;
      }
      const board: Rectangle = {
        left: left - cellWidth / 2,
        top: center(top) - cellHeight / 2,
        width: 15 * cellWidth,
        height: 15 * cellHeight,
      };
      if (board.left < -2 || board.top < -2 || board.left + board.width > image.width + 2 || board.top + board.height > image.height + 2) {
        continue;
      }
      return { board, cellWidth, cellHeight, rows: [top, bottom], columns };
    }
  }
  throw new GeometryError("board-not-found", "Could not find a consistent 15 × 15 board from the red premium squares.");
}

function locateRack(image: PixelImage, board: Rectangle): { slots: Rectangle[]; band: Run } {
  const afterBoard = Math.ceil(board.top + board.height + 5);
  const hits: number[] = [];
  for (let y = afterBoard; y < Math.min(image.height, Math.floor(image.height * 0.95)); y++) {
    let count = 0;
    for (let x = 0; x < image.width; x++) if (isRackTile(...rgb(image, x, y))) count++;
    if (count > image.width * 0.3) hits.push(y);
  }
  const bands = grouped(hits, 3).filter((run) => size(run) >= image.width * 0.02);
  for (const band of bands) {
    const sampleY = Math.min(band.end, band.start + 4);
    const tanPixels: number[] = [];
    for (let x = 0; x < image.width; x++) if (isRackTile(...rgb(image, x, sampleY))) tanPixels.push(x);
    const columns = grouped(tanPixels, 1).filter((run) => size(run) >= image.width * 0.07);
    if (columns.length !== 7) continue;
    const centers = columns.map(center);
    const pitch = (centers[6] - centers[0]) / 6;
    if (pitch <= 0 || centers.some((value, index) => Math.abs(value - (centers[0] + pitch * index)) > pitch * 0.12)) continue;
    const slots = columns.map((column) => {
      const tileSize = size(column) + 4;
      return { left: column.start - 2, top: band.start - 2, width: tileSize, height: tileSize };
    });
    if (slots.some((slot) => slot.left < 0 || slot.left + slot.width > image.width || slot.top + slot.height > image.height)) continue;
    return { slots, band };
  }
  throw new GeometryError("rack-not-found", "Could not find seven evenly spaced rack tiles below the board.");
}

export function locateBoardAndRack(image: PixelImage): LocatedGeometry {
  if (image.width < 240 || image.height < 400 || image.data.length !== image.width * image.height * 4) {
    throw new GeometryError("invalid-grid", "Image is too small or has invalid pixel data.");
  }
  const { board, cellWidth, cellHeight, rows, columns } = locateBoard(image);
  const rack = locateRack(image, board);
  return {
    board,
    rackSlots: rack.slots,
    cellWidth,
    cellHeight,
    evidence: {
      redRowBands: rows.map((run) => ({ left: 0, top: run.start, width: image.width, height: size(run) })),
      redColumnBands: columns.map((run) => ({ left: run.start, top: rows[0].start, width: size(run), height: rows[1].end - rows[0].start + 1 })),
      rackBand: { left: 0, top: rack.band.start, width: image.width, height: size(rack.band) },
    },
  };
}

export function pixelsFromImage(image: HTMLImageElement, maxLongSide = 2400): PixelImage {
  const originalWidth = image.naturalWidth;
  const originalHeight = image.naturalHeight;
  if (!originalWidth || !originalHeight) throw new GeometryError("invalid-grid", "Image has not finished decoding.");
  if (originalHeight <= originalWidth) throw new GeometryError("invalid-grid", "Use a portrait screenshot with the full board and rack visible.");
  const scale = Math.min(1, maxLongSide / Math.max(originalWidth, originalHeight));
  const width = Math.max(1, Math.round(originalWidth * scale));
  const height = Math.max(1, Math.round(originalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new GeometryError("invalid-grid", "Canvas pixel access is unavailable.");
  context.drawImage(image, 0, 0, width, height);
  return { width, height, data: context.getImageData(0, 0, width, height).data };
}

export async function decodeScreenshot(file: File): Promise<PixelImage> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new GeometryError("invalid-grid", "Use a JPEG, PNG, or WebP screenshot.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return pixelsFromImage(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}
