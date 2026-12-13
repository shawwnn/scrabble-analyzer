import type { BoardTileInput, DictionaryName, Move } from "./api";
import type {
  DefensiveForesightConfidence,
  DefensiveForesightCoverage,
  DefensiveForesightEvidenceSource,
  DefensiveForesightSeverity,
  DefensiveForesightStatus,
  DefensiveForesightTriggerCode,
} from "./foresight-defensive";

export type DefensiveForesightEvidence = {
  source: DefensiveForesightEvidenceSource;
  detail: string;
  tiles?: string[];
  coordinates?: string[];
  legalWords?: string[];
};

export type DefensiveForesightWarning = {
  code: DefensiveForesightTriggerCode;
  severity: DefensiveForesightSeverity;
  confidence: DefensiveForesightConfidence;
  evidence: DefensiveForesightEvidence[];
  reason: string;
  affectedCoordinates?: string[];
  possibleReplies?: string[];
  probability?: number | null;
  immediateScore?: number;
  threatReduction?: number | null;
};

export type DefensiveForesightCandidateGroup = {
  id: string;
  currentMove: Move | null;
  warnings: DefensiveForesightWarning[];
};

export type DefensiveForesightRequest = {
  board: BoardTileInput[];
  rack: string[];
  dictionary: DictionaryName;
  bag: string[];
  candidates: Move[];
  opponentRack?: string[];
  opponentMove?: Move;
  pendingMove?: Move;
  endgameThreshold?: number;
};

export type DefensiveForesightResponse = {
  status: DefensiveForesightStatus;
  coverage: DefensiveForesightCoverage;
  warnings: DefensiveForesightWarning[];
  candidateGroups?: DefensiveForesightCandidateGroup[];
  recommendedMove?: Move;
  message?: string;
  durationMs?: number;
};
