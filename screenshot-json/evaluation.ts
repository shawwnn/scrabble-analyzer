export type BoardCell = string | { letter: string; blank?: boolean } | { unknown: true };

export type Position = {
  board: Record<string, BoardCell>;
  rack: string;
};

export type DifferenceKind =
  | "extra-tile"
  | "missing-tile"
  | "wrong-letter"
  | "wrong-blank"
  | "uncertain-tile"
  | "rack-letter";

export type Difference = {
  kind: DifferenceKind;
  location: string;
  expected: string;
  actual: string;
};

export type Evaluation = {
  exactBoard: boolean;
  exactRack: boolean;
  differences: Difference[];
  occupiedExpected: number;
  occupiedCandidate: number;
  autoReadTiles: number;
};

const COORDINATE = /^[A-O](?:[1-9]|1[0-5])$/;
const LETTER = /^[A-Z]$/;

export function coordinates(): string[] {
  const result: string[] = [];
  for (let row = 1; row <= 15; row++) {
    for (let col = 0; col < 15; col++) {
      result.push(`${String.fromCharCode(65 + col)}${row}`);
    }
  }
  return result;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readCell(value: unknown, allowUnknown: boolean): BoardCell | null {
  if (typeof value === "string" && LETTER.test(value)) return value;
  if (!isRecord(value)) return null;
  if (allowUnknown && value.unknown === true && Object.keys(value).length === 1) {
    return { unknown: true };
  }
  if (typeof value.letter !== "string" || !LETTER.test(value.letter)) return null;
  if (value.blank !== undefined && typeof value.blank !== "boolean") return null;
  return { letter: value.letter, ...(value.blank === true ? { blank: true } : {}) };
}

export function parsePosition(value: unknown, allowUnknown = false): Position {
  if (!isRecord(value) || !isRecord(value.board) || typeof value.rack !== "string") {
    throw new Error('Position must contain a "board" map and a "rack" string.');
  }
  if (value.rack.length < 1 || value.rack.length > 7 || !/^[A-Z?]+$/.test(value.rack)) {
    throw new Error("Rack must contain 1–7 uppercase letters or ? in slot order.");
  }
  const board: Position["board"] = {};
  for (const [coordinate, rawCell] of Object.entries(value.board)) {
    if (!COORDINATE.test(coordinate)) throw new Error(`Invalid coordinate ${coordinate}.`);
    const cell = readCell(rawCell, allowUnknown);
    if (!cell) throw new Error(`Invalid board cell at ${coordinate}.`);
    board[coordinate] = cell;
  }
  return { board, rack: value.rack };
}

/** Duplicate keys disappear in JSON.parse, so inspect the source before parsing. */
export function duplicateBoardKeys(source: string): string[] {
  const boardToken = /"board"\s*:/g.exec(source);
  if (!boardToken) return [];
  const start = source.indexOf("{", boardToken.index + boardToken[0].length);
  if (start < 0) return [];
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  let depth = 0;
  let quoted = false;
  let escaped = false;
  let token = "";
  for (let index = start; index < source.length; index++) {
    const char = source[index];
    if (quoted) {
      if (escaped) { escaped = false; token += char; continue; }
      if (char === "\\") { escaped = true; continue; }
      if (char === '"') {
        quoted = false;
        if (depth === 1 && source.slice(index + 1).match(/^\s*:/)) {
          if (seen.has(token)) duplicates.add(token);
          seen.add(token);
        }
      } else {
        token += char;
      }
      continue;
    }
    if (char === '"') { quoted = true; token = ""; continue; }
    if (char === "{") depth++;
    if (char === "}" && --depth === 0) break;
  }
  return [...duplicates];
}

export function parseWildcardCoordinates(value: unknown, id: number, board: Position["board"]): string[] {
  if (!isRecord(value) || !Array.isArray(value[String(id)])) {
    throw new Error(`Missing wildcard list for pair ${id}.`);
  }
  const result = value[String(id)] as unknown[];
  const seen = new Set<string>();
  for (const coordinate of result) {
    if (typeof coordinate !== "string" || !COORDINATE.test(coordinate)) {
      throw new Error(`Invalid wildcard coordinate in pair ${id}.`);
    }
    if (seen.has(coordinate)) throw new Error(`Duplicate wildcard ${coordinate} in pair ${id}.`);
    if (!(coordinate in board)) throw new Error(`Wildcard ${coordinate} is not occupied in pair ${id}.`);
    seen.add(coordinate);
  }
  return result as string[];
}

function letter(cell: BoardCell): string | null {
  if (typeof cell === "string") return cell;
  return "letter" in cell ? cell.letter : null;
}

function blank(cell: BoardCell): boolean {
  return typeof cell === "object" && "blank" in cell && cell.blank === true;
}

export function referenceCandidate(expected: Position, wildcardCoordinates: readonly string[]): Position {
  const blanks = new Set(wildcardCoordinates);
  return {
    board: Object.fromEntries(Object.entries(expected.board).map(([coordinate, cell]) => [
      coordinate,
      blanks.has(coordinate) ? { letter: letter(cell), blank: true } : letter(cell),
    ])) as Position["board"],
    rack: expected.rack,
  };
}

export function evaluatePosition(
  expected: Position,
  wildcardCoordinates: readonly string[],
  candidate: Position,
): Evaluation {
  const expectedBlanks = new Set(wildcardCoordinates);
  const differences: Difference[] = [];
  let autoReadTiles = 0;
  for (const coordinate of coordinates()) {
    const want = expected.board[coordinate];
    const got = candidate.board[coordinate];
    const wantLetter = want ? letter(want) : null;
    const gotLetter = got ? letter(got) : null;
    if (!want && got) {
      differences.push({ kind: "extra-tile", location: coordinate, expected: "empty", actual: gotLetter ?? "unknown" });
    } else if (want && !got) {
      differences.push({ kind: "missing-tile", location: coordinate, expected: wantLetter ?? "unknown", actual: "empty" });
    } else if (want && got && gotLetter === null) {
      differences.push({ kind: "uncertain-tile", location: coordinate, expected: wantLetter ?? "unknown", actual: "unknown" });
    } else if (want && got && wantLetter !== gotLetter) {
      differences.push({ kind: "wrong-letter", location: coordinate, expected: wantLetter ?? "unknown", actual: gotLetter ?? "unknown" });
    } else if (want && got && expectedBlanks.has(coordinate) !== blank(got)) {
      differences.push({ kind: "wrong-blank", location: coordinate, expected: expectedBlanks.has(coordinate) ? "blank" : "normal", actual: blank(got) ? "blank" : "normal" });
    } else if (want && got) {
      autoReadTiles++;
    }
  }
  for (let slot = 0; slot < Math.max(expected.rack.length, candidate.rack.length); slot++) {
    if (expected.rack[slot] !== candidate.rack[slot]) {
      differences.push({ kind: "rack-letter", location: `rack ${slot + 1}`, expected: expected.rack[slot] ?? "empty", actual: candidate.rack[slot] ?? "empty" });
    }
  }
  return {
    exactBoard: !differences.some((item) => item.kind !== "rack-letter"),
    exactRack: !differences.some((item) => item.kind === "rack-letter"),
    differences,
    occupiedExpected: Object.keys(expected.board).length,
    occupiedCandidate: Object.keys(candidate.board).length,
    autoReadTiles,
  };
}
