import { seededTiles, type BoardTile } from "@/lib/game-data";
import { formatCoordinate } from "@shared/coordinates";
import { getPremium } from "@shared/premiums";
import { tilePoints } from "@shared/tiles";
import type { PointerEvent as ReactPointerEvent } from "react";
import DragOverlay from "@/components/DragOverlay";
import BoardZoomViewport from "@/components/BoardZoomViewport";
import type { DragState } from "@/hooks/usePointerDragDrop";
import { useHasCoarsePointer } from "@/hooks/use-mobile";

const premiumStyles = {
  tw: "bg-premium-tw text-white",
  dw: "bg-premium-dw text-white",
  tl: "bg-premium-tl text-white",
  dl: "bg-premium-dl text-white",
  star: "bg-premium-star text-white",
};
const premiumLabels = { tw: "TW", dw: "DW", tl: "TL", dl: "DL", star: "★" };

type Props = {
  board?: Record<string, BoardTile>;
  pending?: Record<string, BoardTile>;
  preview?: Record<string, BoardTile>;
  onCellClick?: (row: number, col: number) => void;
  onCellDrop?: (row: number, col: number) => void;
  onPendingDragStart?: (key: string) => void;
  onPendingTilePointerDown?: (
    key: string,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  onBoardTileDragStart?: (key: string) => void;
  onBoardTilePointerDown?: (
    key: string,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  canDragBoardTile?: (key: string, tile: BoardTile) => boolean;
  shouldSuppressClick?: () => boolean;
  validationStatus?: "unchanged" | "valid" | "invalid";
  affectedKeys?: string[];
  hookOpenKeys?: string[];
  hookTileKeys?: string[];
  moveScore?: number;
  dragState?: DragState | null;
  reviewSelectedKey?: string;
  reviewFlaggedKeys?: ReadonlySet<string>;
};

export default function ScrabbleBoard({
  board = Object.fromEntries(
    Object.entries(seededTiles).map(([key, letter]) => [
      key,
      { letter, points: tilePoints[letter] },
    ]),
  ),
  pending = {},
  preview = {},
  onCellClick,
  onCellDrop,
  onPendingDragStart,
  onPendingTilePointerDown,
  onBoardTileDragStart,
  onBoardTilePointerDown,
  canDragBoardTile,
  shouldSuppressClick,
  validationStatus = "unchanged",
  affectedKeys = [],
  hookOpenKeys = [],
  hookTileKeys = [],
  moveScore = 0,
  dragState = null,
  reviewSelectedKey,
  reviewFlaggedKeys,
}: Props) {
  const hasCoarsePointer = useHasCoarsePointer();
  const directManipulationEnabled = !hasCoarsePointer;
  const affectedKeySet = new Set(affectedKeys);
  const hookOpenSet = new Set(hookOpenKeys);
  const hookTileSet = new Set(hookTileKeys);
  const columns = Array.from({ length: 15 }, (_, index) =>
    String.fromCharCode(65 + index),
  );
  const rows = Array.from({ length: 15 }, (_, index) => index + 1);

  return (
    <div className="scrabble-board-width board-shell mx-auto min-w-0">
      <BoardZoomViewport className="scrabble-board-shell">
        <div className="relative min-w-0">
        <div
          className="scrabble-board-gap pointer-events-none absolute inset-x-[clamp(2px,0.4vw,4px)] -top-1 z-10 grid grid-cols-15 text-center text-[clamp(5px,1vw,8px)] font-bold leading-none text-slate-400 sm:-top-2"
          aria-label="Board columns A through O"
        >
          {columns.map((column) => (
            <span key={column} className="grid place-items-center leading-none">
              {column}
            </span>
          ))}
        </div>
        <div
          className="scrabble-board-gap pointer-events-none absolute inset-y-[clamp(2px,0.4vw,4px)] -left-1 z-10 grid grid-rows-[repeat(15,minmax(0,1fr))] text-center text-[clamp(5px,1vw,8px)] font-bold leading-none text-slate-400 sm:-left-2"
          aria-label="Board rows 1 through 15"
        >
          {rows.map((row) => (
            <span key={row} className="grid place-items-center leading-none">
              {row}
            </span>
          ))}
        </div>
        <div className="scrabble-board-grid scrabble-board-gap [container-type:inline-size] grid aspect-square w-full min-w-0 grid-cols-15 grid-rows-[repeat(15,minmax(0,1fr))] border border-board-edge bg-board-deep">
          {Array.from({ length: 225 }, (_, index) => {
            const row = Math.floor(index / 15);
            const col = index % 15;
            const key = `${row},${col}`;
            const coordinate = formatCoordinate(row, col);
            const premium = getPremium(row, col);
            const tile = pending[key] ?? preview[key] ?? board[key];
            const isPending = Boolean(pending[key]);
            const isPreview = !isPending && Boolean(preview[key]);
            const isAffected = affectedKeySet.has(key);
            const pendingKeys = Object.keys(pending);
            const scoreAnchor = pendingKeys[pendingKeys.length - 1] === key;
            const tileTextClass = tile?.wildcard
              ? "text-sky-500"
              : "text-[#2e2d38]";
            const isDragTarget =
              dragState?.target?.kind === "board" &&
              dragState.target.row === row &&
              dragState.target.col === col;
            const boardTileCanDrag = Boolean(
              directManipulationEnabled &&
                tile &&
                !isPreview &&
                (onBoardTileDragStart || onBoardTilePointerDown) &&
                (canDragBoardTile?.(key, tile) ?? true),
            );
            return (
              <button
                type="button"
                key={key}
                data-coordinate={coordinate}
                data-board-cell="true"
                data-action-id={reviewSelectedKey === undefined ? undefined : "scan-square"}
                data-board-key={key}
                data-drag-letter={tile?.letter}
                data-drag-points={tile?.points}
                data-drag-wildcard={tile?.wildcard ? "true" : undefined}
                aria-label={(
                  tile
                    ? `${tile.letter} at ${coordinate} (zero-based row ${row}, column ${col})${isPending ? ", pending" : isPreview ? ", analysis preview" : ""}`
                    : `Empty board square ${coordinate} (zero-based row ${row}, column ${col})`
                ) + (reviewFlaggedKeys?.has(key) ? ", needs review" : "")}
                aria-pressed={reviewSelectedKey === undefined ? undefined : reviewSelectedKey === key}
                onClick={() => {
                  if (shouldSuppressClick?.()) return;
                  onCellClick?.(row, col);
                }}
                onPointerDown={(event) => {
                  if (directManipulationEnabled && isPending)
                    onPendingTilePointerDown?.(key, event);
                  else if (boardTileCanDrag)
                    onBoardTilePointerDown?.(key, event);
                }}
                draggable={
                  directManipulationEnabled && (isPending || boardTileCanDrag)
                }
                onDragStart={() => {
                  if (directManipulationEnabled && isPending)
                    onPendingDragStart?.(key);
                  else if (boardTileCanDrag) onBoardTileDragStart?.(key);
                }}
                onDragOver={(event) => {
                  if (onCellDrop) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  onCellDrop?.(row, col);
                }}
                className={`board-cell relative min-h-0 min-w-0 rounded-[var(--scrabble-board-cell-radius)] text-[clamp(6px,1.45vw,11px)] font-black shadow-[inset_0_0_0_1px_rgba(148,163,184,.08)] ${premium ? premiumStyles[premium] : "bg-board"} ${isAffected && validationStatus === "valid" ? "ring-2 ring-inset ring-emerald-400" : ""} ${isAffected && validationStatus === "invalid" ? "ring-2 ring-inset ring-rose-500" : ""} ${isPending && validationStatus === "unchanged" ? "ring-2 ring-inset ring-amber-300" : ""} ${isDragTarget && dragState?.target?.valid ? "drag-drop-target-valid" : ""} ${isDragTarget && !dragState?.target?.valid ? "drag-drop-target-invalid" : ""} ${onCellDrop ? "touch-none" : ""} ${onCellClick ? "cursor-pointer hover:brightness-110 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-primary" : "cursor-default"}`}
              >
                {premium && !tile && (
                  <span className="absolute inset-0 grid place-items-center tracking-tight opacity-90">
                    {premiumLabels[premium]}
                  </span>
                )}
                {tile && (
                  <span
                    className={`absolute inset-0 grid place-items-center rounded-[var(--scrabble-board-cell-radius)] border text-[clamp(8px,3cqw,24px)] leading-none shadow-[0_1px_2px_rgba(15,23,42,.16)] ${isAffected && validationStatus === "valid" ? `border-emerald-400 bg-tile ${tileTextClass}` : isAffected && validationStatus === "invalid" ? `border-rose-500 bg-tile ${tileTextClass}` : isPending ? `border-amber-300 bg-tile ${tileTextClass}` : isPreview ? `border-primary bg-primary/10 ${tileTextClass}` : `border-[#d6bc82] bg-tile ${tileTextClass}`} `}
                  >
                    {tile.letter}
                    <small className="absolute bottom-[7%] right-[8%] text-[clamp(4px,0.8cqw,6px)] font-bold">
                      {tile.points}
                    </small>
                  </span>
                )}
                {reviewFlaggedKeys?.has(key) && <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 rounded-[var(--scrabble-board-cell-radius)] ring-2 ring-inset ring-orange-500" />}
                {reviewSelectedKey === key && <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 rounded-[var(--scrabble-board-cell-radius)] outline outline-2 outline-primary" />}
                {(hookOpenSet.has(key) || hookTileSet.has(key)) && (
                  <span aria-hidden="true" className={`pointer-events-none absolute inset-0 z-10 rounded-[var(--scrabble-board-cell-radius)] ${hookOpenSet.has(key) ? "bg-cyan-400/30 ring-2 ring-inset ring-cyan-500" : "ring-2 ring-inset ring-violet-500"}`} />
                )}
                {isPending &&
                  scoreAnchor &&
                  validationStatus === "valid" &&
                  moveScore > 0 && (
                    <span className="pointer-events-none absolute left-[62%] top-[92%] z-20 whitespace-nowrap rounded-full bg-emerald-500 px-1 py-0.5 text-[8px] font-extrabold text-white shadow">
                      +{moveScore}
                    </span>
                  )}
              </button>
            );
          })}
        </div>
        </div>
      </BoardZoomViewport>
      <DragOverlay dragState={dragState} />
    </div>
  );
}
