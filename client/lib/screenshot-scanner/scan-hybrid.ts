import { GeometryError, locateBoardAndRack, type PixelImage } from "./geometry.ts";
import { scanPixels, type ScanResult } from "./scan.ts";
import { locateBoardWithMarkers } from "./marker-geometry.ts";

export type GeometryMethod = "native" | "markers";
export type HybridScanResult = ScanResult & { geometryMethod: GeometryMethod };

export async function scanHybrid(image: PixelImage): Promise<HybridScanResult> {
  let geometry;
  let geometryMethod: GeometryMethod = "native";
  try {
    geometry = locateBoardAndRack(image);
  } catch (error) {
    if (!(error instanceof GeometryError) || !["board-not-found", "rack-not-found"].includes(error.code)) throw error;
    geometry = locateBoardWithMarkers(image);
    geometryMethod = "markers";
  }
  return { ...scanPixels(image, geometry), geometryMethod };
}
