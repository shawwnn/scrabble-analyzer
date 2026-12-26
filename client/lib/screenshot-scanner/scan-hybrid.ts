import { GeometryError, locateBoardAndRack, type PixelImage } from "./geometry.ts";
import { scanPixels, type ScanResult } from "./scan.ts";

export type GeometryMethod = "native" | "opencv";
export type HybridScanResult = ScanResult & { geometryMethod: GeometryMethod };

export async function scanHybrid(image: PixelImage): Promise<HybridScanResult> {
  let geometry;
  let geometryMethod: GeometryMethod = "native";
  try {
    geometry = locateBoardAndRack(image);
  } catch (error) {
    if (!(error instanceof GeometryError) || !["board-not-found", "rack-not-found"].includes(error.code)) throw error;
    const { locateBoardWithOpenCv } = await import("./opencv-geometry.ts");
    geometry = await locateBoardWithOpenCv(image);
    geometryMethod = "opencv";
  }
  return { ...scanPixels(image, geometry), geometryMethod };
}
