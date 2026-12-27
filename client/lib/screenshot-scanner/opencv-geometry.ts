import { GeometryError, type LocatedGeometry, type PixelImage } from "./geometry.ts";
import { locateBoardFromMarkers, type Point } from "./marker-geometry.ts";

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

export async function locateBoardWithOpenCv(image: PixelImage): Promise<LocatedGeometry> {
  if (image.width < 240 || image.height <= image.width || image.data.length !== image.width * image.height * 4) {
    throw new GeometryError("invalid-grid", "Use a full portrait screenshot.");
  }
  const cv = await loadCv();
  return locateBoardFromMarkers(image, redComponents(image, cv));
}
