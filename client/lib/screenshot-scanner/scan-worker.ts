import { scanHybrid } from "./scan-hybrid";
import type { PixelImage } from "./geometry";

self.onmessage = async (event: MessageEvent<PixelImage>) => {
  try {
    self.postMessage({ result: await scanHybrid(event.data) });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : "Screenshot could not be read." });
  }
};
