/**
 * Shared code between client and server
 * Useful to share types between client and server
 * and/or small pure JS functions that can be used on both client and server
 */

/**
 * Example response type for /api/demo
 */
export interface DemoResponse {
  message: string;
}

export const DICTIONARY_NAMES = ["CSW2024", "NWL2023"] as const;
export type DictionaryName = (typeof DICTIONARY_NAMES)[number];

export type Direction = "horizontal" | "vertical";

export interface BoardTileInput {
  row: number;
  col: number;
  letter: string;
  blank?: boolean;
}

export interface AnalyzeRequest {
  board: BoardTileInput[];
  rack: string[];
  dictionary?: DictionaryName;
  dictionaries?: DictionaryName[];
  limitPerWordLength?: number;
  allowInvalidBoardWords?: boolean;
  filter?: AnalysisFilter;
  groupOffset?: number;
  groupSort?: AnalysisGroupSort;
}

export type AnalysisGroupSort = {
  mode: "letters" | "points" | "alphabetical";
  direction: "ascending" | "descending";
};

export type AnalysisMode = "summary" | "legacy";

export interface AnalysisFilter {
  /** Text that must occur in the move's main word. */
  contains?: string;
  coordinate?: string;
  /** When true, moves matching the supplied filter are removed instead. */
  exclude?: boolean;
  /** Literal contiguous sequence supplied by nonblank rack tiles. */
  sequence?: string;
  /** Maximum existing board letters allowed in the main word. */
  extraBoardLetters?: number;
}

/** Rows and columns are 0-based; (7, 7) is the center square. */
export interface PlacedTile {
  row: number;
  col: number;
  letter: string;
  blank?: boolean;
}

export interface MoveHook {
  row: number;
  col: number;
  letter: string;
}

export interface Move {
  word: string;
  wordLength: number;
  row: number;
  col: number;
  direction: Direction;
  firstTile: PlacedTile | null;
  tiles: PlacedTile[];
  rackTilesUsed: number;
  leftoverRack: string[];
  hooks: MoveHook[];
  /** Existing board tiles used by the main word or a perpendicular cross-word. */
  boardTilesUsed: MoveHook[];
  bingo: boolean;
  bingoBonus: number;
  score: number;
  crosswords: string[];
}

export interface MoveRecommendation extends Move {
  explanation: string;
}

export interface WordGroupSummary {
  id: string;
  word: string;
  rank?: number;
  bestMove: Move;
  placementCount: number;
}

export interface DictionaryAnalysis {
  dictionary: DictionaryName;
  recommendation: MoveRecommendation | null;
  suggestions: Move[];
  groups: WordGroupSummary[];
  totalWordGroups: number;
  totalPlacements: number;
  suggestionCountsByLength: Record<string, number>;
  suggestionCountsByLengthAtLeast30?: Record<string, number>;
  warnings?: string[];
}

export interface AnalyzeResponse extends DictionaryAnalysis {
  /** Main and cross words from the full unfiltered search, before ranking limits. */
  playableWords?: Partial<Record<DictionaryName, string[]>>;
  mode: "summary";
  board: BoardTileInput[];
  rack: string[];
  sequenceExample?: string;
  /** Diverse legal word candidates for Foresight, reused from this analysis pass. */
  foresightCandidates?: Move[];
  comparisons: DictionaryAnalysis[];
}

export interface AnalyzerWarmupResponse {
  ready: true;
  dictionaries: DictionaryName[];
}

export interface PlacementAnalysisRequest {
  board: BoardTileInput[];
  rack: string[];
  dictionary: DictionaryName;
  word: string;
  allowInvalidBoardWords?: boolean;
}

export interface PlacementAnalysisResponse {
  mode: "placements";
  dictionary: DictionaryName;
  word: string;
  placements: Move[];
  totalPlacements: number;
  warnings?: string[];
}

export interface AnalyzeErrorResponse {
  error: string;
  issues?: string[];
  code?: ImageAnalyzeErrorCode;
}

export interface FutureWordsRequest {
  rack: string[];
  sequence: string;
  bag: string[];
  dictionaries: DictionaryName[];
  maxBagTiles: number;
  offset?: number;
  sort?: "length" | "alphabetical";
  direction?: "ascending" | "descending";
}

export interface FutureWord {
  word: string;
  /** Physical bag tiles required; ? is a blank tile. */
  bagTiles: string[];
}

export interface FutureWordsResponse {
  results: Array<{ dictionary: DictionaryName; words: FutureWord[]; total: number }>;
  pageSize: number;
}

export const IMAGE_ANALYZE_ERROR_CODES = [
  "GEMINI_API_ERROR",
  "IMAGE_NOT_RECOGNIZED",
  "OCR_EXTRACTION_FAILED",
  "ANALYSIS_FAILED",
] as const;
export type ImageAnalyzeErrorCode = (typeof IMAGE_ANALYZE_ERROR_CODES)[number];

export interface ImageAnalyzeRequest {
  image: { mimeType: string; data: string };
  dictionary?: DictionaryName;
}
