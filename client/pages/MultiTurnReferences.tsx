import { placedTiles } from "@/lib/reference-tiles";
import { downloadReferenceJson } from "@/lib/reference-export";
import { checkContinuity } from "@shared/reference-continuity";
import { normalizeRack } from "@/lib/rack";
import { nextGameId } from "@shared/reference-rules";
import { authenticatedRequest } from "@/lib/authenticated-fetch";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import BlankTileDialog from "@/components/BlankTileDialog";
import KeyboardTileStatus from "@/components/KeyboardTileStatus";
import MobileTilePicker from "@/components/MobileTilePicker";
import RackTileRow from "@/components/RackTileRow";
import TurnPager from "@/components/game/TurnPager";
import { useUnsavedReference } from "@/hooks/useUnsavedReference";
import { useBoardEditor } from "@/hooks/useBoardEditor";
import { useTurnNavigation } from "@/hooks/useTurnNavigation";
import type { BoardTile } from "@/lib/game-data";
import { formatCoordinate, parseCoordinate } from "@shared/coordinates";
import { tilePoints } from "@shared/tiles";
import type { ReferenceNotes } from "@shared/reference-notes";
import ReferenceMobileActions from "@/components/ReferenceMobileActions";
import TabletDisclosure from "@/components/TabletDisclosure";
import ReferenceQuickEditor, { type ReferencePanel } from "@/components/ReferenceQuickEditor";
import { ArrowLeft, ArrowRight, Download, FileText, ListPlus, Pencil,
  MoreHorizontal, RotateCcw, ShieldCheck, Trash2, Type } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ReferenceNotesEditor from "@/components/ReferenceNotesEditor";
import { useReferenceAutosave } from "@/hooks/useReferenceAutosave";
import { referenceNetworkError, referenceSaveError } from "@/lib/reference-save-error";
import { validateReferenceNotes } from "@shared/reference-notes";

type Alternative = {
  rank: number;
  word: string;
  score: number;
  played?: boolean;
};
type SerializedBoardCell = string | { letter: string; blank?: boolean };
type GameplayTurn = ReferenceNotes & {
  turn: number;
  turnId?: string;
  player: string;
  rack: string[];
  played: {
    word: string;
    score: number;
    placementNote: string;
    start?: string;
    direction: "horizontal" | "vertical";
    tiles?: { coordinate: string; letter: string; blank: boolean }[];
  };
  scoreAfter: { you: number | null; opponent: number | null } | null;
  bagCount: number | null;
  alternatives: Alternative[];
  reviewStatus: "draft" | "needs-review" | "verified";
  sequenceStart?: "empty" | "free-form";
  boardBefore?: Record<string, SerializedBoardCell>;
  boardAfter?: Record<string, SerializedBoardCell>;
};
type GameplayReference = {
  gameId: string;
  title: string;
  dictionary?: string;
  status: string;
  revision?: number;
  turns: GameplayTurn[];
};
type GameSummary = {
  gameId: string;
  title: string;
  status: string;
  turnCount: number;
  canDelete?: boolean;
};

function toBoard(
  boardBefore: Record<string, SerializedBoardCell> = {},
): Record<string, BoardTile> {
  return Object.fromEntries(
    Object.entries(boardBefore).flatMap(([coordinate, value]) => {
      const parsed = parseCoordinate(coordinate);
      const letter = typeof value === "string" ? value : value.letter;
      const wildcard = typeof value !== "string" && value.blank === true;
      return parsed
        ? [
            [
              `${parsed.row},${parsed.col}`,
              {
                letter,
                points: wildcard ? 0 : (tilePoints[letter] ?? 0),
                ...(wildcard ? { wildcard: true } : {}),
              },
            ],
          ]
        : [];
    }),
  );
}

function getBoardAfter(
  turn: GameplayTurn,
): Record<string, SerializedBoardCell> {
  return {
    ...(turn.boardBefore ?? {}),
    ...Object.fromEntries(
      (turn.played.tiles ?? []).map((tile) => [tile.coordinate, tile.letter]),
    ),
    ...(turn.boardAfter ?? {}),
  };
}

function serializeBoard(board: Record<string, BoardTile>): Record<string, SerializedBoardCell> {
  return Object.fromEntries(Object.entries(board).map(([key, tile]) => {
    const [row, col] = key.split(",").map(Number);
    return [formatCoordinate(row, col),
      tile.wildcard ? { letter: tile.letter, blank: true } : tile.letter];
  }));
}

export default function MultiTurnReferences() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [games, setGames] = useState<GameSummary[]>([]);
  const [creating, setCreating] = useState(false);
  const [draftId, setDraftId] = useState("");
  const [orderWarning, setOrderWarning] = useState("");
  const [startMode, setStartMode] = useState<"empty" | "free-form">("empty");
  const [reference, setReference] = useState<GameplayReference | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [loadRetry, setLoadRetry] = useState(0);
  const [mobilePanel, setMobilePanel] = useState<ReferencePanel>(null);
  const [metadataDirty, setMetadataDirty] = useState(false);
  const latestDraftSnapshot = useRef("");
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const editor = useBoardEditor(true);
  const gameId = creating ? draftId : searchParams.get("game") ?? "";
  const turnNumber = Math.max(1, Number(searchParams.get("turn") ?? "1") || 1);
  const selectedGame = games.find((game) => game.gameId === gameId);
  const canDelete = Boolean(!creating && selectedGame?.canDelete && saveState !== "saving");

  useEffect(() => {
    let active = true;
    fetch("/api/gameplay-references")
      .then((response) => {
        if (!response.ok) throw new Error("Game list request failed");
        return response.json() as Promise<{ games: GameSummary[] }>;
      })
      .then(({ games: nextGames }) => {
        if (!active) return;
        if (!Array.isArray(nextGames)) throw new Error("Invalid game list");
        setGames(nextGames);
        setListError(null);
        if (!creating && !nextGames.some((game) => game.gameId === gameId) && nextGames[0])
          setSearchParams(
            { game: nextGames[0].gameId, turn: "1" },
            { replace: true },
          );
      })
      .catch(() => { if (active) setListError("Unable to load gameplay references."); });
    return () => { active = false; };
  }, [gameId, creating, loadRetry, setSearchParams]);

  useEffect(() => {
    if (creating || !gameId) return;
    let active = true;
    setReference(null);
    setDetailError(null);
    fetch(`/api/gameplay-references/${encodeURIComponent(gameId)}`)
      .then((response) => {
        if (!response.ok) throw new Error("Reference not found");
        return response.json() as Promise<GameplayReference>;
      })
      .then((data) => {
        if (!active) return;
        if (!Array.isArray(data.turns)) throw new Error("Invalid turns");
        setReference(data);
      })
      .catch(() => { if (active) setDetailError("Unable to load this gameplay reference."); });
    return () => { active = false; };
  }, [gameId, creating, loadRetry]);

  const turn = useMemo(
    () =>
      reference?.turns.find((item) => item.turn === turnNumber) ??
      reference?.turns[0],
    [reference, turnNumber],
  );
  const turnIndex =
    turn && reference
      ? reference.turns.findIndex((item) => item.turn === turn.turn)
      : -1;
  const hasVerifiedBoard = Boolean(
    turn?.boardBefore && turn.played.start && turn.played.tiles?.length,
  );
  const boardAfter = turn ? getBoardAfter(turn) : {};
  const continuityIssues = checkContinuity(reference?.turns.map((item) =>
    item.turn === turn?.turn ? { ...item, boardAfter: serializeBoard(editor.board) } : item) ?? []);
  const dirty = Boolean(turn && (
    JSON.stringify(editor.board) !== JSON.stringify(toBoard(boardAfter)) ||
    editor.rack !== turn.rack.join("")
  ));
  useUnsavedReference(dirty || metadataDirty);
  const isReviewed = Boolean(
    turn?.reviewStatus === "verified",
  );

  useEffect(() => {
    if (!turn) return;
    editor.load(toBoard(boardAfter), turn.rack.join(""),
      { historyScope: `${gameId}/${turn.turnId ?? turn.turn}` });
    setSaveState("idle");
  }, [gameId, turn?.turn]);

  function keepCurrentBoard() {
    if (!turn || !creating) return;
    if (dirty) setMetadataDirty(true);
    setReference((current) => current && ({
      ...current, turns: current.turns.map((item) => item.turn === turn.turn
        ? { ...item, boardAfter: serializeBoard(editor.board), rack: [...editor.rack] } : item),
    }));
  }

  const selectTurnAtIndex = useCallback(
    (nextIndex: number) => {
      if (!reference || nextIndex < 0 || nextIndex >= reference.turns.length)
        return;
      keepCurrentBoard();
      setSearchParams({
        game: gameId,
        turn: String(reference.turns[nextIndex].turn),
      });
    },
    [gameId, reference, setSearchParams, creating, turn, editor.board, editor.rack],
  );

  const turnNavigation = useTurnNavigation({
    itemCount: reference?.turns.length ?? 0,
    position: turnIndex,
    mode: "reference",
    onPositionChange: selectTurnAtIndex,
  });

  function selectTurn(nextTurn: number) {
    keepCurrentBoard();
    setSearchParams({ game: gameId, turn: String(nextTurn) });
  }

  function selectGame(nextGame: string) {
    if (saveState === "saving") return;
    if ((dirty || metadataDirty) && !window.confirm("Discard unsaved changes and open another game?")) return;
    setCreating(false);
    setSearchParams({ game: nextGame, turn: "1" });
  }

  function startNewGame() {
    if (saveState === "saving") return;
    if ((dirty || metadataDirty) && !window.confirm("Discard unsaved changes and start a new game?")) return;
    const id = nextGameId(games.map((game) => game.gameId));
    const firstTurn: GameplayTurn = {
      turn: 1, turnId: crypto.randomUUID(), player: "You", rack: [],
      played: { word: "", score: 0, placementNote: "", direction: "horizontal" },
      scoreAfter: null, bagCount: null, alternatives: [], reviewStatus: "draft",
      sequenceStart: "empty", boardBefore: {},
    };
    setDraftId(id);
    setStartMode("empty");
    setReference({ gameId: id, title: "New game reference", status: "draft", turns: [firstTurn] });
    setSearchParams({ game: id, turn: "1" });
    setCreating(true);
    setMetadataDirty(false);
    editor.load({}, "", { historyScope: `${id}/${firstTurn.turnId}` });
  }

  async function saveGameDraft() {
    if (!reference || !turn) return;
    const savingSnapshot = latestDraftSnapshot.current;
    setSaveState("saving");
    setError(null);
    const turns = reference.turns.map((item) => item.turn === turn.turn
      ? { ...item, boardAfter: serializeBoard(editor.board), rack: [...editor.rack] }
      : item);
    const recorded = turns.map((item) => ({ ...item, played: {
      ...item.played, tiles: placedTiles(item.boardBefore, item.boardAfter),
    } }));
    const draft = { ...reference, turns: recorded, status: "draft", revision: reference.revision ?? 0 };
    const noteError = recorded.map((item) => validateReferenceNotes(
      { ...item }, { allowIncompletePlayType: true },
    )).find(Boolean);
    if (noteError) {
      setError(noteError);
      setSaveState("error");
      return;
    }
    const exists = reference.revision !== undefined || games.some((game) => game.gameId === gameId);
    try {
      const response = await authenticatedRequest(
        exists ? `/api/gameplay-references/${gameId}` : "/api/gameplay-references",
        { method: exists ? "PUT" : "POST", body: JSON.stringify(draft) },
      );
      if (!response.ok) throw await referenceSaveError(response);
      const saved = await response.json() as GameplayReference;
      const hasNewerEdits = latestDraftSnapshot.current !== savingSnapshot;
      setGames((current) => exists
        ? current.map((game) => game.gameId === gameId
          ? { ...game, title: saved.title, status: saved.status, turnCount: recorded.length, canDelete: true }
          : game)
        : [...current, { gameId, title: draft.title, status: "draft", turnCount: recorded.length, canDelete: true }]);
      setReference((current) => hasNewerEdits && current
        ? { ...current, revision: saved.revision } : saved);
      setSaveState(hasNewerEdits ? "idle" : "saved");
      if (!hasNewerEdits) {
        setMetadataDirty(false);
      }
    } catch (reason) {
      setError(referenceNetworkError(reason));
      setSaveState("error");
    }
  }

  function addContinuation() {
    if (!reference || !turn) return;
    setMetadataDirty(true);
    const board = serializeBoard(editor.board);
    const next: GameplayTurn = {
      turn: reference.turns.length + 1, turnId: crypto.randomUUID(), player: "Opponent", rack: [],
      played: { word: "", score: 0, placementNote: "", direction: "horizontal" },
      scoreAfter: null, bagCount: null, alternatives: [], reviewStatus: "draft",
      boardBefore: board, boardAfter: board,
    };
    setReference({ ...reference, turns: [
      ...reference.turns.map((item) => item.turn === turn.turn
        ? { ...item, boardAfter: board, rack: [...editor.rack] } : item),
      next,
    ] });
    setSearchParams({ game: gameId, turn: String(next.turn) });
    editor.load(toBoard(board), "", { historyScope: `${gameId}/${next.turnId}` });
  }

  function addRestart(mode: "empty" | "free-form") {
    if (!reference) return;
    setMetadataDirty(true);
    const previous = reference.turns.map((item) => item.turn === turn?.turn
      ? { ...item, boardAfter: serializeBoard(editor.board), rack: [...editor.rack] } : item);
    const next: GameplayTurn = {
      turn: reference.turns.length + 1, turnId: crypto.randomUUID(), player: "You", rack: [],
      played: { word: "", score: 0, placementNote: "", direction: "horizontal" },
      scoreAfter: null, bagCount: null, alternatives: [], reviewStatus: "draft",
      sequenceStart: mode, boardBefore: {}, boardAfter: {},
    };
    setReference({ ...reference, turns: [...previous, next] });
    setSearchParams({ game: gameId, turn: String(next.turn) });
    editor.load({}, "", { historyScope: `${gameId}/${next.turnId}` });
  }

  function reorderTurn(step: -1 | 1) {
    if (!reference || !turn) return;
    setMetadataDirty(true);
    const from = reference.turns.findIndex((item) => item.turn === turn.turn);
    const to = from + step;
    if (to < 0 || to >= reference.turns.length || reference.turns[from].sequenceStart ||
        reference.turns[to].sequenceStart) {
      setOrderWarning("A restart is the start of a sequence. Move turns within that sequence.");
      return;
    }
    const turns = reference.turns.map((item) => ({
      ...item, turnId: item.turnId ?? crypto.randomUUID(),
      ...(item.turn === turn.turn && { boardAfter: serializeBoard(editor.board), rack: [...editor.rack] }),
    }));
    [turns[from], turns[to]] = [turns[to], turns[from]];
    setReference({ ...reference, turns: turns.map((item, index) => ({ ...item, turn: index + 1 })) });
    setOrderWarning(`Board continuity may have changed from turn ${Math.min(from, to) + 1} onward.`);
    setSearchParams({ game: gameId, turn: String(to + 1) });
  }

  function exportGame() {
    if (!reference) return;
    const turns = reference.turns.map((item) => item.turn === turn?.turn && dirty
      ? { ...item, boardAfter: serializeBoard(editor.board), reviewStatus: "draft" as const }
      : item);
    downloadReferenceJson("game-data.json", { ...reference, turns });
  }

  function editDraftTurn(change: Partial<GameplayTurn>) {
    setMetadataDirty(true);
    setReference((current) => current && ({
      ...current,
      turns: current.turns.map((item) => item.turn === turn?.turn ? { ...item, ...change } : item),
    }));
  }

  function inheritPreviousBoard(): void {
    if (!turn || !reference || turnIndex <= 0) return;
    const previousTurn = reference.turns[turnIndex - 1];
    editor.load(toBoard(getBoardAfter(previousTurn)), turn.rack.join(""), { recordEdit: true });
    setSaveState("idle");
  }

  async function saveTurnCorrection(): Promise<void> {
    if (!turn) return;
    setSaveState("saving");
    const boardAfter = serializeBoard(editor.board);
    try {
      const response = await authenticatedRequest(
        `/api/gameplay-references/${encodeURIComponent(gameId)}/turns/${turn.turn}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ boardAfter }),
        },
      );
      if (!response.ok) throw new Error("Turn save failed");
      const nextReference = (await response.json()) as GameplayReference;
      setReference(nextReference);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  function retryLoading() {
    setListError(null);
    setDetailError(null);
    setLoadRetry((current) => current + 1);
  }

  function requestDelete() {
    if (!reference || !canDelete) return;
    setDeleteError(null);
    setDeleteOpen(true);
  }

  function editReference() {
    if (!reference || creating) return;
    setDraftId(gameId);
    setStartMode(turn?.sequenceStart ?? "empty");
    setMetadataDirty(false);
    setCreating(true);
  }

  async function confirmDelete() {
    if (!selectedGame) return;
    setDeleteLoading(true);
    try {
      const response = await authenticatedRequest(`/api/gameplay-references/${encodeURIComponent(gameId)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(body?.error ?? `Delete failed (${response.status}).`);
      }
      const remaining = games.filter((game) => game.gameId !== gameId);
      setGames(remaining);
      setReference(null);
      setDeleteOpen(false);
      setDeleteLoading(false);
      setSearchParams(remaining[0] ? { game: remaining[0].gameId, turn: "1" } : {});
    } catch (reason) {
      setDeleteError(reason instanceof Error ? reason.message : "Could not delete this reference.");
      setDeleteLoading(false);
    }
  }

  const draftSnapshot = JSON.stringify({ reference, board: editor.board, rack: editor.rack,
    });
  latestDraftSnapshot.current = draftSnapshot;
  const flushGameDraft = useReferenceAutosave(draftSnapshot,
    Boolean(creating && reference && (dirty || metadataDirty)), saveGameDraft);

  return (
    <div className="reference-mobile-editor multi-turn-reference space-y-6">
      <div className="reference-multi-heading">
        <h1 className="text-2xl font-extrabold tracking-tight">Multi-Turn References</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={startNewGame} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">
            Create Game Reference
          </button>
          {!creating && reference &&
            <button type="button" onClick={editReference}
              className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold">Edit reference</button>}
          {reference && <button type="button" onClick={exportGame}
            className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold">Download game-data.json</button>}
          {!creating && reference && <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Reference actions"
                className="rounded-lg border border-border bg-card p-2"><MoreHorizontal className="h-5 w-5" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem disabled={!canDelete} onSelect={requestDelete} className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" /> Delete reference
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>}
        </div>
      </div>
      {creating && <button type="button" onClick={() => addRestart("empty")}
        className="rounded-lg border border-primary p-2">Restart from empty board</button>}
      {creating && <button type="button" onClick={() => addRestart("free-form")}
        className="rounded-lg border border-primary p-2">Restart from free-form board</button>}
      {creating && <button type="button" onClick={addContinuation}
        className="rounded-lg border border-primary p-2">Add next turn</button>}
      {creating && <button type="button" onClick={() => reorderTurn(-1)}
        className="rounded-lg border border-primary p-2">Move turn earlier</button>}
      {creating && <button type="button" onClick={() => reorderTurn(1)}
        className="rounded-lg border border-primary p-2">Move turn later</button>}
      {creating && continuityIssues.map((issue, index) =>
        <p key={`${issue.turn}-${index}`} role="status"
          className="reference-desktop-fields rounded-lg border border-amber-400 p-2">
          Turn {issue.turn} · {issue.severity} · {issue.message}
        </p>)}
      {orderWarning && <p role="status" className="reference-desktop-fields rounded-lg border border-amber-400 p-2">
        {orderWarning}
      </p>}
      {creating && <button type="button" onClick={() => void flushGameDraft()} disabled={saveState === "saving"}
        className="rounded-lg bg-primary p-2 text-primary-foreground">Save game draft</button>}
      {creating && <section className="reference-desktop-fields space-y-2 rounded-xl border border-border p-3">
        <label className="block">Game name
          <input value={reference?.title ?? ""} onChange={(event) => {
            setReference((current) => current ? { ...current, title: event.target.value } : current);
            setMetadataDirty(true);
          }}
            className="w-full rounded-lg border border-input p-2" />
        </label>
        <label className="block">Starting board
          <select value={startMode} onChange={(event) => {
            const mode = event.target.value as typeof startMode;
            setStartMode(mode);
            editDraftTurn({ sequenceStart: mode });
          }}
            className="w-full rounded-lg border border-input p-2">
            <option value="empty">Empty board</option>
            <option value="free-form">Free-form board</option>
          </select>
        </label>
      </section>}
      {creating && turn?.sequenceStart === "free-form" &&
        <button type="button" onClick={() => editDraftTurn({ boardBefore: serializeBoard(editor.board) })}
          className="rounded-lg border border-primary p-2">
          Use current board as starting position
        </button>}
      {creating && turn && <section className="reference-desktop-fields grid gap-2 rounded-xl border border-border p-3
        md:grid-cols-2">
        <div className="hidden lg:col-span-2 lg:block">
          <ReferenceNotesEditor reason={turn.reason ?? ""} foresightNote={turn.foresight_note ?? ""}
            playType={turn.play_type ?? ""} onReason={(reason) => editDraftTurn({ reason })}
            onForesightNote={(foresight_note) => editDraftTurn({ foresight_note,
              ...(!foresight_note.trim() && { play_type: undefined }) })}
            onPlayType={(play_type) => editDraftTurn({ play_type: play_type || undefined })} />
        </div>
        <label>Player name for this turn
          <input value={turn.player} onChange={(event) => editDraftTurn({ player: event.target.value })}
            placeholder="You or opponent"
            className="w-full rounded-lg border border-input p-2" />
        </label>
        <details className="md:col-span-2 rounded-lg border border-border p-3">
          <summary className="cursor-pointer font-semibold">Optional recorded facts</summary>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <label>Played word
              <input value={turn.played.word} onChange={(event) => editDraftTurn({
                played: { ...turn.played, word: event.target.value.toUpperCase() },
              })} className="w-full rounded-lg border border-input p-2" />
            </label>
            <label>Move score
              <input type="number" value={turn.played.score} onChange={(event) => editDraftTurn({
                played: { ...turn.played, score: Number(event.target.value) },
              })} className="w-full rounded-lg border border-input p-2" />
            </label>
            <label>Bag count
              <input type="number" min="0" value={turn.bagCount ?? ""}
                onChange={(event) => editDraftTurn({
                  bagCount: event.target.value ? Number(event.target.value) : null,
                })}
                className="w-full rounded-lg border border-input p-2" />
            </label>
            {(["you", "opponent"] as const).map((side) => <label key={side}>Score after · {side}
              <input type="number" value={turn.scoreAfter?.[side] ?? ""} onChange={(event) => {
                const value = event.target.value ? Number(event.target.value) : null;
                editDraftTurn({ scoreAfter: {
                  you: side === "you" ? value : turn.scoreAfter?.you ?? null,
                  opponent: side === "opponent" ? value : turn.scoreAfter?.opponent ?? null,
                } });
              }} className="w-full rounded-lg border border-input p-2" />
            </label>)}
            <label className="md:col-span-2">Move notes
              <textarea value={turn.played.placementNote} onChange={(event) => editDraftTurn({
                played: { ...turn.played, placementNote: event.target.value },
              })} className="w-full rounded-lg border border-input p-2" />
            </label>
            <div className="md:col-span-2">
              <p className="font-semibold">Alternatives</p>
              {turn.alternatives.map((alternative, index) => <div key={index} className="flex gap-2">
                <input aria-label={`Alternative ${index + 1} word`} value={alternative.word}
                  onChange={(event) => editDraftTurn({ alternatives: turn.alternatives.map((item, position) =>
                    position === index ? { ...item, word: event.target.value } : item) })}
                  className="min-w-0 flex-1 rounded-lg border border-input p-2" />
                <input aria-label={`Alternative ${index + 1} score`} type="number" value={alternative.score}
                  onChange={(event) => editDraftTurn({ alternatives: turn.alternatives.map((item, position) =>
                    position === index ? { ...item, score: Number(event.target.value) } : item) })}
                  className="w-20 rounded-lg border border-input p-2" />
              </div>)}
              <button type="button" onClick={() => editDraftTurn({ alternatives: [
                ...turn.alternatives, { rank: turn.alternatives.length + 1, word: "", score: 0 },
              ] })} className="mt-2 rounded-lg border border-primary p-2">Add alternative</button>
            </div>
            <label>Start coordinate
              <input value={turn.played.start ?? ""} onChange={(event) => editDraftTurn({
                played: { ...turn.played, start: event.target.value.toUpperCase() },
              })} className="w-full rounded-lg border border-input p-2" />
            </label>
            <label>Direction
              <select value={turn.played.direction} onChange={(event) => editDraftTurn({
                played: { ...turn.played, direction: event.target.value as "horizontal" | "vertical" },
              })} className="w-full rounded-lg border border-input p-2">
                <option value="horizontal">Horizontal</option><option value="vertical">Vertical</option>
              </select>
            </label>
          </div>
        </details>
      </section>}
      <section className="reference-desktop-fields grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm
        md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <label className="text-sm font-semibold">
          Game
          <select
            value={gameId}
            onChange={(event) => selectGame(event.target.value)}
            className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
            disabled={!games.length && !creating}
          >
            {creating && <option value={draftId}>{reference?.title ?? draftId}</option>}
            {games.map((game) => (
              <option key={game.gameId} value={game.gameId}>
                {game.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Turn
          <select
            value={turn?.turn ?? turnNumber}
            onChange={(event) => selectTurn(Number(event.target.value))}
            className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
            disabled={!reference}
          >
            {reference?.turns.map((item) => (
              <option key={item.turn} value={item.turn}>
                Turn {item.turn} · {item.player} · {item.played.word}
              </option>
            ))}
          </select>
        </label>
      </section>

      {(listError || detailError) && <div role="alert"
        className="space-y-2 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-700">
        <p>{listError || detailError}</p>
        <button type="button" onClick={retryLoading} className="rounded-lg border border-rose-400 px-3 py-2">
          Retry loading
        </button>
      </div>}
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 p-4 text-sm font-semibold text-rose-700"
        >
          {error}
        </p>
      )}
      {!turn && !error && !listError && !detailError && (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Loading gameplay reference…
        </p>
      )}
      {turn && reference && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Turn {turn.turn} · {turn.player}
              </p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight">
                {turn.played.word}{" "}
                <span className="text-primary">{turn.played.score} pts</span>
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${isReviewed ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}
            >
              {isReviewed ? "Verified" : "Needs coordinate review"}
            </span>
          </div>

          <div className="reference-board-stack scrabble-board-split-grid grid xl:items-start">
            <div className="space-y-3">
              <KeyboardTileStatus
                enabled={editor.keyboardHotkeysEnabled}
                armed={editor.keyboardBoardArmed}
                selectedLetter={editor.selectedLetter}
                onToggle={editor.toggleKeyboardHotkeys}
              />
              <MobileTilePicker
                selectedLetter={editor.selectedLetter}
                canUndo={editor.canUndo}
                onSelect={(letter) => {
                  editor.setSelectedLetter(letter);
                  editor.setSelectedRackIndex(null);
                }}
                onClear={() => editor.setSelectedLetter("")}
                onUndo={editor.undoLastPlacement}
              />
              <ScrabbleBoard
                board={editor.board}
                onCellClick={editor.clickCell}
                onCellDrop={editor.dropTile}
                onBoardTileDragStart={editor.setDraggedBoardKey}
                onBoardTilePointerDown={(key, event) =>
                  editor.startPointerDrag({ kind: "board", key }, event)
                }
                shouldSuppressClick={editor.consumeSuppressedClick}
                dragState={editor.dragState}
              />
              {!hasVerifiedBoard && !turn.boardAfter && (
                <p className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3 text-sm leading-5 text-amber-800">
                  This turn has no confirmed board coordinates yet. Place the
                  board manually, then save this turn correction.
                </p>
              )}
              <div className="rounded-xl bg-muted p-4 text-sm">
                <p>
                  <strong>Rack:</strong> {turn.rack.join(" ")}
                </p>
                <p className="mt-1">
                  <strong>Bag:</strong> {turn.bagCount ?? "unknown"} tiles ·{" "}
                  <strong>Direction:</strong> {turn.played.direction}
                </p>
                {turn.scoreAfter && (
                  <p className="mt-1">
                    <strong>Score:</strong> You {turn.scoreAfter.you ?? "unknown"} — Opponent{" "}
                    {turn.scoreAfter.opponent ?? "unknown"}
                  </p>
                )}
              </div>
              <RackTileRow
                value={editor.rack}
                selectedIndex={editor.selectedRackIndex}
                draggedIndex={editor.draggedRackIndex}
                dragTarget={editor.dragState?.target}
                ariaLabel="Reference rack tiles"
                onPointerDown={(index, event) =>
                  editor.startPointerDrag({ kind: "rack", index }, event)
                }
                onSelectIndex={(index) => {
                  if (editor.consumeSuppressedClick()) return;
                  editor.setSelectedRackIndex(index);
                  editor.setSelectedLetter("");
                }}
                onDragStart={editor.setDraggedRackIndex}
                onDragEnd={() => editor.setDraggedRackIndex(null)}
                onMoveIndex={editor.moveRackTile}
                onDropIndex={(index) => {
                  if (editor.draggedRackIndex !== null) {
                    editor.moveRackTile(editor.draggedRackIndex, index);
                  }
                }}
              />
              <div className="hidden lg:block">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Letter palette
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "?"].map((letter) => (
                    <button
                      type="button"
                      key={letter}
                      onClick={() => {
                        editor.setSelectedLetter(letter);
                        editor.setSelectedRackIndex(null);
                      }}
                      className={`grid h-8 w-8 place-items-center rounded-md border text-xs font-bold ${editor.selectedLetter === letter && editor.selectedRackIndex === null ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}
                    >
                      {letter}
                    </button>
                  ))}
                </div>
              </div>
              <div className="hidden rounded-xl border border-primary/20 bg-primary/5 p-3 lg:block">
                <p className="text-xs leading-5 text-muted-foreground">
                  Use the previous turn as your starting board, then place the
                  current move and save this turn.
                </p>
                <button
                  type="button"
                  onClick={inheritPreviousBoard}
                  disabled={turnIndex <= 0 || saveState === "saving"}
                  className="mt-3 w-full rounded-lg border border-primary/30 bg-background px-3 py-2 text-sm font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Load previous turn board
                </button>
                <button
                  type="button"
                  onClick={saveTurnCorrection}
                  disabled={saveState === "saving"}
                  className="mt-2 w-full rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-wait disabled:opacity-60"
                >
                  {saveState === "saving"
                    ? "Saving turn…"
                    : "Save turn correction"}
                </button>
                {saveState === "saved" && (
                  <p
                    role="status"
                    className="mt-2 text-xs font-semibold text-emerald-700"
                  >
                    Turn correction saved.
                  </p>
                )}
                {saveState === "error" && (
                  <p
                    role="alert"
                    className="mt-2 text-xs font-semibold text-rose-700"
                  >
                    Could not save this turn.
                  </p>
                )}
              </div>
            </div>
            <TabletDisclosure title="View recorded alternatives">
              <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                <div className="border-b border-border p-4">
                  <h2 className="text-lg font-bold">Recorded alternatives</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Evidence shown in the captured reference UI; not yet an engine
                    comparison.
                  </p>
                </div>
                <div className="divide-y divide-border">
                  {turn.alternatives.map((alternative) => (
                    <div
                      key={`${alternative.rank}-${alternative.word}-${alternative.score}`}
                      className={`grid grid-cols-[3rem_minmax(0,1fr)_5rem] items-center gap-3 p-4 ${alternative.played ? "bg-primary/5" : ""}`}
                    >
                      <span className="text-sm font-semibold text-muted-foreground">
                        #{alternative.rank}
                      </span>
                      <span className="font-bold">
                        {alternative.word}
                        {alternative.played && (
                          <span className="ml-2 rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                            PLAYED
                          </span>
                        )}
                      </span>
                      <span className="text-right font-extrabold text-primary">
                        {alternative.score}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </TabletDisclosure>
          </div>

          <TurnPager
            position={turnNavigation.position}
            total={reference.turns.length}
            canPrevious={turnNavigation.canPrevious}
            canNext={turnNavigation.canNext}
            onPrevious={turnNavigation.goPrevious}
            onNext={turnNavigation.goNext}
          />
          <BlankTileDialog
            open={Boolean(editor.wildcardKey)}
            onOpenChange={(open) => {
              if (!open) editor.setWildcardKey(null);
            }}
            onSelect={editor.chooseWildcardLetter}
          />
        </>
      )}
      <ReferenceMobileActions onPick={() => setMobilePanel("pick")} onNotes={() => setMobilePanel("details")}
        notesAction
        onRack={() => setMobilePanel("rack")}
        onUndo={editor.undoLastEdit} canUndo={editor.canUndoEdit}
        onSave={() => void flushGameDraft()} onNew={startNewGame}
        saving={saveState === "saving"} saveDisabled={!reference || (!creating && reference.status !== "draft")}
        status={saveState === "error" ? "Retry save" : saveState === "saving" ? "Saving" :
          dirty || metadataDirty ? "Unsaved" : saveState === "saved" ? "Saved" : "Ready"}
        groups={[{ id: "game-reference-actions", label: "Game reference",
          description: "Edit this game and its turns", icon: FileText, actions: [
            { id: "game-reference-pick-tile", label: "Pick tile", icon: Type,
              onSelect: () => setMobilePanel("pick") },
            { id: "game-reference-details", label: "Details and notes", icon: FileText,
              onSelect: () => setMobilePanel("details") },
            { id: "game-reference-retry-load", label: "Retry loading", icon: RotateCcw,
              disabled: !listError && !detailError, onSelect: retryLoading },
            { id: "game-reference-add-turn", label: "Add next turn", icon: ListPlus,
              disabled: !creating, onSelect: addContinuation },
            { id: "game-reference-restart", label: "Restart from empty board", icon: RotateCcw,
              disabled: !creating, onSelect: () => addRestart("empty") },
            { id: "game-reference-restart-freeform", label: "Restart from free-form board", icon: RotateCcw,
              disabled: !creating, onSelect: () => addRestart("free-form") },
            { id: "game-reference-move-earlier", label: "Move turn earlier", icon: ArrowLeft,
              disabled: !creating || turnIndex <= 0, onSelect: () => reorderTurn(-1) },
            { id: "game-reference-move-later", label: "Move turn later", icon: ArrowRight,
              disabled: !creating || turnIndex >= (reference?.turns.length ?? 0) - 1,
              onSelect: () => reorderTurn(1) },
            { id: "game-reference-edit-draft", label: "Edit reference", icon: Pencil,
              disabled: creating || !reference, onSelect: editReference },
            { id: "game-reference-use-start", label: "Use board as starting position", icon: Pencil,
              disabled: !creating || turn?.sequenceStart !== "free-form",
              onSelect: () => editDraftTurn({ boardBefore: serializeBoard(editor.board) }) },
            { id: "game-reference-inherit-board", label: "Load previous turn board", icon: ArrowLeft,
              disabled: !turn || turnIndex <= 0, onSelect: inheritPreviousBoard },
            { id: "game-reference-download", label: "Download JSON", icon: Download,
              disabled: !reference, onSelect: exportGame },
            { id: "game-reference-verify", label: "Save turn correction", icon: ShieldCheck,
              disabled: !turn, onSelect: saveTurnCorrection },
            { id: "game-reference-delete", label: "Delete reference", icon: Trash2, destructive: true,
              disabled: !canDelete, onSelect: requestDelete },
          ] }]} />
      <ReferenceQuickEditor panel={mobilePanel} onClose={() => setMobilePanel(null)}
        rack={editor.rack} onRack={(value) => editor.editRack(normalizeRack(value))}
        rackReadOnly={!creating}
        selectedLetter={editor.selectedLetter} canUndo={editor.canUndo}
        onSelect={(letter) => { editor.setSelectedLetter(letter); editor.setSelectedRackIndex(null); }}
        onClear={() => editor.setSelectedLetter("")} onUndo={editor.undoLastPlacement}
        details={turn && <div className="space-y-4">
          <label className="block text-sm font-semibold">Game
            <select value={gameId} onChange={(event) => selectGame(event.target.value)}
              className="mt-2 w-full rounded-lg border border-input bg-background p-3">
              {creating && <option value={draftId}>{reference?.title ?? draftId}</option>}
              {games.map((game) => <option key={game.gameId} value={game.gameId}>{game.title}</option>)}
            </select>
          </label>
          {creating && <label className="block text-sm font-semibold">Game name
            <input value={reference?.title ?? ""} onChange={(event) => {
              setReference((current) => current ? { ...current, title: event.target.value } : current);
              setMetadataDirty(true);
            }}
              className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
          </label>}
          <label className="block text-sm font-semibold">Turn
            <select value={turn.turn} onChange={(event) => selectTurn(Number(event.target.value))}
              className="mt-2 w-full rounded-lg border border-input bg-background p-3">
              {reference?.turns.map((item) => <option key={item.turn} value={item.turn}>
                Turn {item.turn} · {item.player} · {item.played.word}
              </option>)}
            </select>
          </label>
          {creating && <label className="block text-sm font-semibold">Player name for this turn
            <input value={turn.player} onChange={(event) => editDraftTurn({ player: event.target.value })}
              placeholder="You or opponent"
              className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
          </label>}
          {creating && turn.sequenceStart && <label className="block text-sm font-semibold">Starting board
            <select value={turn.sequenceStart} onChange={(event) => {
              const mode = event.target.value as "empty" | "free-form";
              setStartMode(mode);
              editDraftTurn({ sequenceStart: mode });
            }} className="mt-2 w-full rounded-lg border border-input bg-background p-3">
              <option value="empty">Empty board</option>
              <option value="free-form">Free-form board</option>
            </select>
          </label>}
          <section className="rounded-lg border border-primary/30 p-3">
            <h3 className="text-sm font-semibold">Turn notes</h3>
            <div className="mt-3">
              <ReferenceNotesEditor reason={turn.reason ?? ""} foresightNote={turn.foresight_note ?? ""}
                disabled={!creating}
                playType={turn.play_type ?? ""} onReason={(reason) => editDraftTurn({ reason })}
                onForesightNote={(foresight_note) => editDraftTurn({ foresight_note,
                  ...(!foresight_note.trim() && { play_type: undefined }) })}
                onPlayType={(play_type) => editDraftTurn({ play_type: play_type || undefined })} />
            </div>
          </section>
          {creating && <details className="rounded-lg border border-border p-3">
            <summary className="cursor-pointer text-sm font-semibold">Optional recorded facts</summary>
            <div className="mt-3 space-y-4">
              {creating && <label className="block text-sm font-semibold">Played word
                <input value={turn.played.word} onChange={(event) => editDraftTurn({
                  played: { ...turn.played, word: event.target.value.toUpperCase() },
                })} className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
              </label>}
              {creating && <label className="block text-sm font-semibold">Move score
                <input type="number" value={turn.played.score} onChange={(event) => editDraftTurn({
                  played: { ...turn.played, score: Number(event.target.value) },
                })} className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
              </label>}
              {creating && <label className="block text-sm font-semibold">Start coordinate
                <input value={turn.played.start ?? ""} onChange={(event) => editDraftTurn({
                  played: { ...turn.played, start: event.target.value.toUpperCase() },
                })} className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
              </label>}
              {creating && <label className="block text-sm font-semibold">Direction
                <select value={turn.played.direction} onChange={(event) => editDraftTurn({
                  played: { ...turn.played, direction: event.target.value as "horizontal" | "vertical" },
                })} className="mt-2 w-full rounded-lg border border-input bg-background p-3">
                  <option value="horizontal">Horizontal</option><option value="vertical">Vertical</option>
                </select>
              </label>}
              {creating && <label className="block text-sm font-semibold">Bag count
                <input type="number" min="0" value={turn.bagCount ?? ""}
                  onChange={(event) => editDraftTurn({
                    bagCount: event.target.value ? Number(event.target.value) : null,
                  })} className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
              </label>}
              {creating && (["you", "opponent"] as const).map((side) =>
                <label key={side} className="block text-sm font-semibold">Score after · {side}
                  <input type="number" value={turn.scoreAfter?.[side] ?? ""} onChange={(event) => {
                    const value = event.target.value ? Number(event.target.value) : null;
                    editDraftTurn({ scoreAfter: {
                      you: side === "you" ? value : turn.scoreAfter?.you ?? null,
                      opponent: side === "opponent" ? value : turn.scoreAfter?.opponent ?? null,
                    } });
                  }} className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
                </label>)}
              {creating && <label className="block text-sm font-semibold">Placement detail
                <textarea value={turn.played.placementNote} onChange={(event) => editDraftTurn({
                  played: { ...turn.played, placementNote: event.target.value },
                })} className="mt-2 min-h-20 w-full rounded-lg border border-input bg-background p-3" />
              </label>}
              {creating && <div className="space-y-2 text-sm font-semibold">
                <p>Alternatives</p>
                {turn.alternatives.map((item, index) => <div key={index} className="flex gap-2">
                  <input aria-label={`Alternative ${index + 1} word`} value={item.word}
                    onChange={(event) => editDraftTurn({ alternatives: turn.alternatives.map((entry, position) =>
                      position === index ? { ...entry, word: event.target.value } : entry) })}
                    className="min-w-0 flex-1 rounded-lg border border-input bg-background p-2" />
                  <input aria-label={`Alternative ${index + 1} score`} type="number" value={item.score}
                    onChange={(event) => editDraftTurn({ alternatives: turn.alternatives.map((entry, position) =>
                      position === index ? { ...entry, score: Number(event.target.value) } : entry) })}
                    className="w-20 rounded-lg border border-input bg-background p-2" />
                </div>)}
                <button type="button" onClick={() => editDraftTurn({ alternatives: [
                  ...turn.alternatives, { rank: turn.alternatives.length + 1, word: "", score: 0 },
                ] })} className="mt-2 rounded-lg border border-primary p-2">Add alternative</button>
              </div>}
            </div>
          </details>}
          {continuityIssues.map((issue, index) =>
            <p key={`${issue.turn}-${index}`} role="status" className="rounded-lg border border-amber-400 p-2 text-sm">
              Turn {issue.turn} · {issue.severity} · {issue.message}
            </p>)}
          {orderWarning && <p role="status" className="rounded-lg border border-amber-400 p-2 text-sm">
            {orderWarning}
          </p>}
          <p className="text-sm font-semibold">Turn {turn.turn} · {turn.player}</p>
          <KeyboardTileStatus enabled={editor.keyboardHotkeysEnabled} armed={editor.keyboardBoardArmed}
            selectedLetter={editor.selectedLetter} onToggle={editor.toggleKeyboardHotkeys} />
        </div>} />
      <AlertDialog open={deleteOpen} onOpenChange={(open) => {
        if (!open && !deleteLoading) { setDeleteOpen(false); setDeleteError(null); }
      }}>
        <AlertDialogContent aria-busy={deleteLoading}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete gameplay reference?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes {selectedGame?.title ?? "this reference"}. {dirty || metadataDirty
                ? "Any unsaved edits will also be discarded. " : ""}This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteLoading}>Keep reference</AlertDialogCancel>
            <AlertDialogAction disabled={deleteLoading} onClick={(event) => {
              event.preventDefault();
              if (!deleteLoading) void confirmDelete();
            }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteLoading ? "Deleting…" : "Delete reference"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
