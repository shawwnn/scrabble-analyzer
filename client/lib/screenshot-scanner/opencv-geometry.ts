import { GeometryError, locateRack, type LocatedGeometry, type PixelImage } from "./geometry.ts";

type Mat = {
  data: Uint8Array;
  data32S: Int32Array;
  rows: number;
  delete(): void;
};
type Cv = {
  Mat: new (rows?: number, cols?: number, type?: number) => Mat;
  CV_8UC1: number;
  CV_32S: number;
  connectedComponentsWithStats(mask: Mat, labels: Mat, stats: Mat, centroids: Mat, connectivity: number, labelType: number): number;
};

let runtime: Promise<Cv> | undefined;
function loadCv(): Promise<Cv> {
  runtime ??= import("@techstark/opencv-js").then(async (module) => {
    const cv = await (module.default as unknown as Promise<Cv>);
    if (!cv?.Mat || !cv.connectedComponentsWithStats) throw new Error("OpenCV.js could not initialize.");
    return cv;
  });
  return runtime;
}

type Point = { x: number; y: number };
type Marker = Point & { col: number; row: number };
const markers: Marker[] = [
  { x: 0, y: 0, col: 0, row: 0 }, { x: 7, y: 0, col: 7, row: 0 }, { x: 14, y: 0, col: 14, row: 0 },
  { x: 0, y: 7, col: 0, row: 7 }, { x: 14, y: 7, col: 14, row: 7 },
  { x: 0, y: 14, col: 0, row: 14 }, { x: 7, y: 14, col: 7, row: 14 }, { x: 14, y: 14, col: 14, row: 14 },
];

// Connected red components provide marker centers even when one edge of the
// board is covered. All coordinates here are in the original image.
function redComponents(image: PixelImage, cv: Cv): Point[] {
  const scale = Math.min(1, 800 / image.width);
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const mask = new cv.Mat(height, width, cv.CV_8UC1);
  const labels = new cv.Mat(), stats = new cv.Mat(), centroids = new cv.Mat();
  try {
    for (let y = 0; y < height; y++) {
      const sy = Math.min(image.height - 1, Math.floor(y / scale));
      for (let x = 0; x < width; x++) {
        const sx = Math.min(image.width - 1, Math.floor(x / scale));
        const i = (sy * image.width + sx) * 4;
        const r = image.data[i], g = image.data[i + 1], b = image.data[i + 2];
        mask.data[y * width + x] = Number(r >= 130 && r <= 230 && g < 110 && b >= 45 && b < 135 && r - g >= 60) * 255;
      }
    }
    const count = cv.connectedComponentsWithStats(mask, labels, stats, centroids, 8, cv.CV_32S);
    const pitch = width / 16;
    const points: Point[] = [];
    for (let label = 1; label < count; label++) {
      const i = label * 5;
      const x = stats.data32S[i], y = stats.data32S[i + 1];
      const w = stats.data32S[i + 2], h = stats.data32S[i + 3], area = stats.data32S[i + 4];
      if (w < pitch * 0.42 || h < pitch * 0.42 || w > pitch * 1.3 || h > pitch * 1.3 || area < pitch * pitch * 0.2) continue;
      points.push({ x: (x + (w - 1) / 2) / scale, y: (y + (h - 1) / 2) / scale });
    }
    if (points.length > 100) throw new GeometryError("board-not-found", "Too many red markers to locate the board.");
    return points;
  } finally { mask.delete(); labels.delete(); stats.delete(); centroids.delete(); }
}

type Fit = { x: number; y: number; pitch: number; matches: number; error: number; score: number };

function fitMarkers(points: Point[], image: PixelImage): Fit {
  const fits: Fit[] = [];
  for (let a = 0; a < points.length; a++) for (let b = a + 1; b < points.length; b++) {
    const p = points[a], q = points[b];
    for (const first of markers) for (const second of markers) {
      const dc = second.col - first.col, dr = second.row - first.row;
      if (dc * dc + dr * dr < 49) continue;
      const pitch = ((q.x - p.x) * dc + (q.y - p.y) * dr) / (dc * dc + dr * dr);
      if (pitch < image.width * 0.76 / 15 || pitch > image.width * 1.01 / 15) continue;
      const x = p.x - first.col * pitch, y = p.y - first.row * pitch;
      const left = x - pitch / 2, top = y - pitch / 2;
      if (left < -2 || left + 15 * pitch > image.width + 2 || top < image.height * 0.15 ||
        top + 15 * pitch > image.height * 0.96 || Math.abs(left + 7.5 * pitch - image.width / 2) > image.width * 0.06) continue;
      let error = 0;
      const matched: Marker[] = [];
      for (const marker of markers) {
        const ex = x + marker.col * pitch, ey = y + marker.row * pitch;
        let nearest = Infinity;
        for (const point of points) nearest = Math.min(nearest, Math.hypot(point.x - ex, point.y - ey) / pitch);
        if (nearest < 0.36) { matched.push(marker); error += nearest; }
      }
      if (matched.length < 3 || Math.max(...matched.map(m => m.col)) - Math.min(...matched.map(m => m.col)) < 7 ||
        Math.max(...matched.map(m => m.row)) - Math.min(...matched.map(m => m.row)) < 7) continue;
      const score = matched.length * 10 - error;
      fits.push({ x, y, pitch, matches: matched.length, error, score });
    }
  }
  fits.sort((a, b) => b.score - a.score);
  const best = fits[0];
  if (!best) throw new GeometryError("board-not-found", "OpenCV could not locate a reliable board.");
  const other = fits.find(f => Math.abs(f.x - best.x) + Math.abs(f.y - best.y) + 14 * Math.abs(f.pitch - best.pitch) > best.pitch * 0.6);
  if (other && best.score - other.score < 2) throw new GeometryError("board-not-found", "OpenCV found ambiguous board positions.");
  return best;
}

export async function locateBoardWithOpenCv(image: PixelImage): Promise<LocatedGeometry> {
  if (image.width < 240 || image.height <= image.width || image.data.length !== image.width * image.height * 4) {
    throw new GeometryError("invalid-grid", "Use a full portrait screenshot.");
  }
  const cv = await loadCv();
  const fit = fitMarkers(redComponents(image, cv), image);
  const board = { left: fit.x - fit.pitch / 2, top: fit.y - fit.pitch / 2, width: fit.pitch * 15, height: fit.pitch * 15 };
  const rack = locateRack(image, board);
  return {
    board, cellWidth: fit.pitch, cellHeight: fit.pitch, rackSlots: rack.slots,
    evidence: { redRowBands: [], redColumnBands: [], rackBand: { left: 0, top: rack.band.start, width: image.width, height: rack.band.end - rack.band.start + 1 } },
  };
}
