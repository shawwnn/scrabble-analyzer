import { useCallback, useRef, useState } from "react";
import type { BoardTile } from "@/lib/game-data";
import { usePointerDragDrop } from "@/hooks/usePointerDragDrop";
import { useTileHotkeys } from "@/hooks/useTileHotkeys";
import { tilePoints } from "@shared/tiles";
import { reorderRack } from "@/lib/rack";

export function useBoardEditor(trackEdits = false, fromRack?: (tile: BoardTile) => BoardTile) {
  type PlacementAction = { key: string; previous?: BoardTile; returnedRackLetter?: string };
  type EditSnapshot = { board: Record<string, BoardTile>; rack: string; editableKeys: Set<string> };
  type EditorDragSource = { kind: "rack"; index: number } | { kind: "board"; key: string };
  type LoadOptions = {
    editableBoardKeys?: ReadonlyArray<string>;
    recordEdit?: boolean;
    preserveEditHistory?: boolean;
    historyScope?: string;
  };
  const [board, setBoard] = useState<Record<string, BoardTile>>({});
  const [rack, setRack] = useState("");
  const [editableBoardKeys, setEditableBoardKeys] = useState<Set<string>>(new Set());
  const [selectedLetter, setSelectedLetter] = useState("");
  const [selectedRackIndex, setSelectedRackIndex] = useState<number | null>(null);
  const [draggedRackIndex, setDraggedRackIndex] = useState<number | null>(null);
  const [draggedBoardKey, setDraggedBoardKey] = useState<string | null>(null);
  const [wildcardKey, setWildcardKey] = useState<string | null>(null);
  const [keyboardHotkeysEnabled, setKeyboardHotkeysEnabled] = useState(true);
  const [keyboardBoardArmed, setKeyboardBoardArmed] = useState(false);
  const [placementHistory, setPlacementHistory] = useState<PlacementAction[]>([]);
  const [editHistory, setEditHistory] = useState<EditSnapshot[]>([]);
  const historyByScope = useRef(new Map<string, EditSnapshot[]>());
  const activeHistoryScope = useRef<string | null>(null);

  function renameHistoryScope(nextScope: string): void {
    const previousScope = activeHistoryScope.current;
    if (previousScope && previousScope !== nextScope) historyByScope.current.delete(previousScope);
    activeHistoryScope.current = nextScope;
  }

  function rememberEdit(): void {
    if (!trackEdits) return;
    setEditHistory((current) => [...current, { board, rack, editableKeys: new Set(editableBoardKeys) }]);
  }

  function undoLastEdit(): void {
    const previous = editHistory[editHistory.length - 1];
    if (!previous) return;
    setBoard(previous.board);
    setRack(previous.rack);
    setEditableBoardKeys(previous.editableKeys);
    setEditHistory((current) => current.slice(0, -1));
    setPlacementHistory([]);
    setWildcardKey(null);
    setSelectedRackIndex(null);
  }

  function editRack(nextRack: string): void {
    if (nextRack === rack) return;
    rememberEdit();
    setRack(nextRack);
  }

  function load(
    nextBoard: Record<string, BoardTile>,
    nextRack: string,
    options: LoadOptions = {},
  ): void {
    if (options.recordEdit) rememberEdit();
    const changingScope = options.historyScope !== undefined &&
      options.historyScope !== activeHistoryScope.current;
    if (changingScope) {
      if (activeHistoryScope.current) historyByScope.current.set(activeHistoryScope.current, editHistory);
      activeHistoryScope.current = options.historyScope ?? null;
      setEditHistory(historyByScope.current.get(options.historyScope ?? "") ?? []);
    }
    setBoard(nextBoard);
    setRack(nextRack);
    setEditableBoardKeys(
      new Set(options.editableBoardKeys ?? Object.keys(nextBoard)),
    );
    setSelectedRackIndex(null);
    setDraggedRackIndex(null);
    setDraggedBoardKey(null);
    setWildcardKey(null);
    setSelectedLetter("");
    setKeyboardBoardArmed(false);
    setPlacementHistory([]);
    if (!changingScope && !options.historyScope && !options.recordEdit && !options.preserveEditHistory)
      setEditHistory([]);
  }

  function clearBoard(): void {
    setBoard({});
    setSelectedLetter("");
    setSelectedRackIndex(null);
    setEditableBoardKeys(new Set());
    setDraggedRackIndex(null);
    setDraggedBoardKey(null);
    setWildcardKey(null);
    setKeyboardBoardArmed(false);
    setPlacementHistory([]);
    setEditHistory([]);
  }

  function rememberPlacement(
    key: string,
    previous: BoardTile | undefined,
    returnedRackLetter?: string,
  ): void {
    setPlacementHistory((current) => [...current, { key, previous, returnedRackLetter }]);
  }

  function placeRackTile(row: number, col: number, rackIndex = draggedRackIndex ?? selectedRackIndex): void {
    if (rackIndex === null) return;
    const letter = rack[rackIndex];
    if (!letter) return;
    const key = `${row},${col}`;
    if (board[key]) return;
    rememberEdit();
    rememberPlacement(key, board[key], rackIndex !== null ? letter : undefined);
    const tile = { letter, points: tilePoints[letter] ?? 0, ...(letter === "?" ? { wildcard: true } : {}) };
    const placed = fromRack ? fromRack(tile) : tile;
    setBoard((current) => ({ ...current, [key]: placed }));
    setEditableBoardKeys((current) => new Set(current).add(key));
    setRack((current) => `${current.slice(0, rackIndex)}${current.slice(rackIndex + 1)}`);
    setDraggedRackIndex(null);
    setSelectedRackIndex(null);
    if (letter === "?") setWildcardKey(`${row},${col}`);
  }

  function moveBoardTile(fromKey: string, row: number, col: number): void {
    const tile = board[fromKey];
    const targetKey = `${row},${col}`;
    if (!tile || !editableBoardKeys.has(fromKey) || (targetKey !== fromKey && board[targetKey])) return;
    if (targetKey === fromKey) return;
    rememberEdit();
    setBoard((current) => { const next = { ...current }; delete next[fromKey]; next[targetKey] = tile; return next; });
    setEditableBoardKeys((current) => {
      const next = new Set(current);
      next.delete(fromKey);
      next.add(targetKey);
      return next;
    });
    if (wildcardKey === fromKey) setWildcardKey(`${row},${col}`);
    setDraggedBoardKey(null);
    setPlacementHistory([]);
  }

  function returnBoardTileToRack(fromKey: string, rackIndex = rack.length): void {
    const tile = board[fromKey];
    if (!tile || !editableBoardKeys.has(fromKey) || rack.length >= 7) return;
    rememberEdit();
    const letter = tile.wildcard ? "?" : tile.letter;
    const insertionIndex = Math.max(0, Math.min(rackIndex, rack.length));
    setBoard((current) => {
      const next = { ...current };
      delete next[fromKey];
      return next;
    });
    setEditableBoardKeys((current) => {
      const next = new Set(current);
      next.delete(fromKey);
      return next;
    });
    setRack((current) => `${current.slice(0, insertionIndex)}${letter}${current.slice(insertionIndex)}`.slice(0, 7));
    if (wildcardKey === fromKey) setWildcardKey(null);
    setDraggedBoardKey(null);
    setPlacementHistory([]);
  }

  function dropTile(row: number, col: number): void {
    if (draggedBoardKey) {
      moveBoardTile(draggedBoardKey, row, col);
      return;
    }
    if (board[`${row},${col}`]) return;
    placeRackTile(row, col);
  }

  function dropPointerTile(source: EditorDragSource, row: number, col: number): void {
    if (source.kind === "board") {
      moveBoardTile(source.key, row, col);
      return;
    }
    placeRackTile(row, col, source.index);
  }

  function clickCell(row: number, col: number): void {
    setKeyboardBoardArmed(true);
    const key = `${row},${col}`;
    if (board[key]) {
      if (!editableBoardKeys.has(key)) return;
      if (board[key].wildcard && board[key].letter === "?") {
        setWildcardKey(key);
        return;
      }
      rememberEdit();
      setBoard((current) => { const next = { ...current }; delete next[key]; return next; });
      setEditableBoardKeys((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
      setRack((current) => `${current}${board[key].wildcard ? "?" : board[key].letter}`.slice(0, 7));
      setPlacementHistory((current) => current.filter((action) => action.key !== key));
      return;
    }
    if (selectedRackIndex !== null) {
      placeRackTile(row, col);
      return;
    }
    if (!selectedLetter) return;
    rememberEdit();
    rememberPlacement(key, board[key]);
    setBoard((current) => ({ ...current, [key]: { letter: selectedLetter, points: tilePoints[selectedLetter] ?? 0, ...(selectedLetter === "?" ? { wildcard: true } : {}) } }));
    setEditableBoardKeys((current) => new Set(current).add(key));
    if (selectedLetter === "?") setWildcardKey(key);
  }

  function undoLastPlacement(): void {
    if (trackEdits) {
      undoLastEdit();
      return;
    }
    const action = placementHistory[placementHistory.length - 1];
    if (!action) return;
    setBoard((current) => {
      const next = { ...current };
      if (action.previous) next[action.key] = action.previous;
      else delete next[action.key];
      return next;
    });
    setEditableBoardKeys((current) => {
      const next = new Set(current);
      if (action.previous) next.add(action.key);
      else next.delete(action.key);
      return next;
    });
    if (action.returnedRackLetter) setRack((current) => `${current}${action.returnedRackLetter}`.slice(0, 7));
    if (wildcardKey === action.key) setWildcardKey(null);
    setPlacementHistory((current) => current.slice(0, -1));
  }

  useTileHotkeys({
    enabled: keyboardHotkeysEnabled && keyboardBoardArmed,
    onKey: (key) => {
      if (key === "Backspace") {
        undoLastPlacement();
        setSelectedLetter("");
        setSelectedRackIndex(null);
        return;
      }
      if (key === "Enter") return;
      setSelectedLetter(key);
      setSelectedRackIndex(null);
    },
  });

  function chooseWildcardLetter(letter: string): void {
    if (!wildcardKey) return;
    rememberEdit();
    setBoard((current) => {
      const tile = current[wildcardKey];
      if (!tile) return current;
      return { ...current, [wildcardKey]: { ...tile, letter, points: 0, wildcard: true } };
    });
    setWildcardKey(null);
  }

  function moveRackTile(fromIndex: number, toIndex: number): void {
    if (fromIndex === toIndex || reorderRack(rack, fromIndex, toIndex) === rack) return;
    rememberEdit();
    setRack((current) => reorderRack(current, fromIndex, toIndex));
    setSelectedRackIndex(toIndex);
    setDraggedRackIndex(null);
  }

  const isBoardTileEditable = useCallback(
    (key: string): boolean => editableBoardKeys.has(key),
    [editableBoardKeys],
  );

  function canDropOnBoard(source: EditorDragSource, row: number, col: number): boolean {
    const key = `${row},${col}`;
    return source.kind === "board"
      ? editableBoardKeys.has(source.key) && (source.key === key || !board[key])
      : !board[key];
  }

  function canDropOnRack(source: EditorDragSource): boolean {
    return source.kind === "rack" || (editableBoardKeys.has(source.key) && rack.length < 7);
  }

  function toggleKeyboardHotkeys(): void {
    setKeyboardHotkeysEnabled((current) => !current);
    setKeyboardBoardArmed(false);
  }

  const pointerDrag = usePointerDragDrop<EditorDragSource>({
    onDrop: dropPointerTile,
    onRackDrop: (source, index) => {
      if (source.kind === "rack") moveRackTile(source.index, index);
      else returnBoardTileToRack(source.key, index);
    },
    canDropOnBoard,
    canDropOnRack,
  });

  return {
    board, rack, setRack, editRack, canUndoEdit: editHistory.length > 0, undoLastEdit,
    renameHistoryScope,
    selectedLetter, setSelectedLetter, selectedRackIndex, setSelectedRackIndex,
    draggedRackIndex, setDraggedRackIndex, draggedBoardKey, setDraggedBoardKey,
    wildcardKey, setWildcardKey, chooseWildcardLetter, keyboardHotkeysEnabled,
    keyboardBoardArmed, toggleKeyboardHotkeys,
    canUndo: trackEdits ? editHistory.length > 0 : placementHistory.length > 0,
    undoLastPlacement, load, clearBoard, clickCell, dropTile, moveRackTile,
    returnBoardTileToRack, isBoardTileEditable, startPointerDrag: pointerDrag.startPointerDrag,
    consumeSuppressedClick: pointerDrag.consumeSuppressedClick, dragState: pointerDrag.dragState,
  };
}
