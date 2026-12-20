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
  existingRisk?: boolean;
  probability?: number | null;
  immediateScore?: number;
  threatReduction?: number | null;
};

export type DefensiveForesightThreatGroup = {
  id: DefensiveForesightTriggerCode;
  code: DefensiveForesightTriggerCode;
  severity: DefensiveForesightSeverity;
  confidence: DefensiveForesightConfidence;
  count: number;
  warnings: DefensiveForesightWarning[];
};

const severityRank: Record<DefensiveForesightSeverity, number> = {
  high: 3,
  warning: 2,
  info: 1,
};

const confidenceRank: Record<DefensiveForesightConfidence, number> = {
  "high-risk": 4,
  likely: 3,
  possible: 2,
  unavailable: 1,
};

export function groupDefensiveWarnings(
  warnings: DefensiveForesightWarning[],
): DefensiveForesightThreatGroup[] {
  const groups = new Map<
    DefensiveForesightTriggerCode,
    DefensiveForesightThreatGroup
  >();

  for (const warning of warnings) {
    const existing = groups.get(warning.code);
    if (existing) {
      existing.warnings.push(warning);
      existing.count += 1;
      if (severityRank[warning.severity] > severityRank[existing.severity]) {
        existing.severity = warning.severity;
      }
      if (
        confidenceRank[warning.confidence] > confidenceRank[existing.confidence]
      ) {
        existing.confidence = warning.confidence;
      }
      continue;
    }
    groups.set(warning.code, {
      id: warning.code,
      code: warning.code,
      severity: warning.severity,
      confidence: warning.confidence,
      count: 1,
      warnings: [warning],
    });
  }

  for (const group of groups.values()) {
    if (group.code !== "HOOK_EXPOSURE") continue;
    group.warnings.sort(
      (left, right) =>
        (right.probability ?? -1) - (left.probability ?? -1) ||
        (left.possibleReplies?.[0] ?? "").localeCompare(
          right.possibleReplies?.[0] ?? "",
        ) ||
        (left.affectedCoordinates?.[0] ?? "").localeCompare(
          right.affectedCoordinates?.[0] ?? "",
        ),
    );
  }

  return [...groups.values()].sort(
    (left, right) =>
      severityRank[right.severity] - severityRank[left.severity] ||
      confidenceRank[right.confidence] - confidenceRank[left.confidence] ||
      right.count - left.count ||
      left.code.localeCompare(right.code),
  );
}

type BoardAccess = { rowOne: number; seven: number; columns: number[] };

export type DefensiveForesightCandidateGroup = {
  access?: { before: BoardAccess; after: BoardAccess };
  id: string;
  currentMove: Move | null;
  warnings: DefensiveForesightWarning[];
  threatGroups?: DefensiveForesightThreatGroup[];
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
