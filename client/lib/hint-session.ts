import type { AnalyzeRequest, PlacedTile } from "@shared/api";
import { loadInitialAnalysis } from "./initial-analysis";
import { analysisRequestKey } from "./shared-analysis-cache";

import { advanceHint, buildHintClues } from "./hint-clues";
import { selectHintCandidates } from "./hint-candidates";
import { checkHintAttempt } from "./hint-attempt";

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

  async hint() {
    const { version, unlocked } = this;
    const data = await this.analyze();
    if (!data || version !== this.version || unlocked !== this.unlocked) return null;
    const { candidates } = selectHintCandidates(data);
    const clues = buildHintClues(data.board, candidates);
    const next = advanceHint(clues, unlocked);
    this.unlocked = next.unlocked;
    return { ...next, hasPlays: candidates.length > 0 };
  }

  async check() {
    const { position, version } = this;
    if (!position) return null;
    const draft = JSON.stringify(position.tiles);
    const data = await this.analyze();
    if (!data || version !== this.version || draft !== JSON.stringify(this.position?.tiles)) return null;
    return checkHintAttempt(data, position.tiles);
  }
}
