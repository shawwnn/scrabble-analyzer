import type { AnalyzeRequest, PlacedTile } from "@shared/api";
import { loadInitialAnalysis } from "./initial-analysis";
import { analysisRequestKey } from "./shared-analysis-cache";

export type HintPosition = { request: AnalyzeRequest; tiles: PlacedTile[]; turn: string };

export class HintSession {
  private position: HintPosition | null = null;
  private key = "";
  private version = 0;
  private unlocked = 0;

  update(position: HintPosition | null) {
    this.position = position;
    const key = position ? JSON.stringify([position.turn, analysisRequestKey(position.request)]) : "";
    if (this.key === key) return;
    this.key = key;
    this.version++;
    this.unlocked = 0;
  }

  async analyze() {
    if (!this.position) return null;
    const version = this.version;
    try {
      const data = await loadInitialAnalysis(this.position.request);
      return version === this.version ? data : null;
    } catch (error) {
      if (version === this.version) throw error;
      return null;
    }
  }
}
