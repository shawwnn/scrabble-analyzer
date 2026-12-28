import ProcessingSpinner from "@/components/analyzer/ProcessingSpinner";
import BoardReturnToggle from "@/components/BoardReturnToggle";
import RackInputTiles from "@/components/RackInputTiles";
import RackTileRow from "@/components/RackTileRow";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import AnalysisSuggestions, {
  getAnalysisComparisons,
  getAnalysisWarnings,
} from "@/components/analyzer/AnalysisSuggestions";
import AnalyzerActionButtons from "@/components/analyzer/AnalyzerActionButtons";
import { useAnalyzerWarmup } from "@/hooks/useAnalyzerWarmup";
import { useAnalyzerSuggestions } from "@/hooks/useAnalyzerSuggestions";
import { requestAnalysis } from "@/lib/analyze-api";
import { waitForAnalyzerWarmup } from "@/lib/analyzer-warmup";
import { loadWordPlacements } from "@/lib/analyzer-analysis";
import { buildAnalyzerResultsBoard } from "@/lib/analyzer-results";
import type { TargetedMoveFilter } from "@/lib/suggestion-filtering";
import { setAnalysisResult } from "@/lib/analyzer-upload-store";
import { useBoardEditor } from "@/hooks/useBoardEditor";
import { useIsTablet } from "@/hooks/use-tablet";
import type { Move } from "@shared/api";
import { Pencil } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

export default function AnalyzerResults() {
  const navigate = useNavigate();
  const { data, error, isLoading } = useAnalyzerSuggestions();
  const editor = useBoardEditor();
  const isTablet = useIsTablet();
  const [tabletPanel, setTabletPanel] = useState<"board" | "results">("board");
  const [selected, setSelected] = useState<Move | null>(null);
  const [rackInput, setRackInput] = useState("");
  const [reanalyzing, setReanalyzing] = useState(false);
  const [rackError, setRackError] = useState("");
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => setSelected(data?.recommendation ?? null), [data]);
  useEffect(() => setRackInput(data?.rack.join("") ?? ""), [data]);

  useEffect(() => {
    if (!data) return;
    const resultsBoard = buildAnalyzerResultsBoard(
      data.board ?? [],
      selected?.tiles ?? [],
    );
    editor.load(
      resultsBoard.board,
      (selected?.leftoverRack ?? data.rack).join(""),
      { editableBoardKeys: resultsBoard.editableBoardKeys },
    );
  }, [data, selected]);

  useEffect(() => {
    if (!data) navigate("/analyzer/manual", { replace: true });
  }, [data, navigate]);

  const currentRack = editor.rack.split("");
  useAnalyzerWarmup(Boolean(data && rackInput.trim()));
  const analyses = useMemo(
    () => (data ? getAnalysisComparisons(data) : []),
    [data],
  );
  const dictionaryWarnings = useMemo(
    () => getAnalysisWarnings(analyses),
    [analyses],
  );
  async function reanalyzeRack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    const rack = rackInput.split("");
    if (!rack.length) {
      setRackError("Enter at least one rack tile.");
      return;
    }
    setRackError("");
    setReanalyzing(true);
    try {
      await waitForAnalyzerWarmup().catch(() => undefined);
      const board = Object.entries(editor.board).map(([key, tile]) => {
        const [row, col] = key.split(",").map(Number);
        return {
          row,
          col,
          letter: tile.letter,
          ...(tile.wildcard ? { blank: true } : {}),
        };
      });
      const result = await requestAnalysis({
        board,
        rack,
        dictionaries: analyses.map((analysis) => analysis.dictionary),
        limitPerWordLength: 5,
        allowInvalidBoardWords: dictionaryWarnings.length > 0,
      });
      setAnalysisResult(result);
    } catch (reason) {
      setRackError(
        reason instanceof Error ? reason.message : "Analysis failed.",
      );
    } finally {
      setReanalyzing(false);
    }
  }

  function clearBoard(): void {
    setAnalysisResult(null);
    navigate("/analyzer/manual", { replace: true });
  }

  function editPosition(): void {
    if (!data) return;
    navigate("/analyzer/manual", {
      state: {
        board: Object.entries(editor.board).map(([key, tile]) => {
          const [row, col] = key.split(",").map(Number);
          return {
            row,
            col,
            letter: tile.letter,
            ...(tile.wildcard ? { blank: true } : {}),
          };
        }),
        rack: editor.rack,
      },
    });
  }

  function selectMove(move: Move): void {
    setSelected(move);
    if (isTablet) setTabletPanel("board");
  }

  return (
    <section className="min-w-0 space-y-6 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
      {isLoading && (
        <div role="status" aria-label="Loading analysis" className="flex justify-center py-10">
          <ProcessingSpinner />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {error.message}
        </div>
      )}

      {data && (
        <>
          {!isTablet && <BoardReturnToggle boardRef={boardRef} />}
          {isTablet && (
            <div className="tablet-results-tabs" aria-label="Analysis view">
              <button type="button" aria-pressed={tabletPanel === "board"}
                onClick={() => setTabletPanel("board")}>Board</button>
              <button type="button" aria-pressed={tabletPanel === "results"}
                onClick={() => setTabletPanel("results")}>Results</button>
            </div>
          )}
          <div className="tablet-results-layout scrabble-board-split-grid grid min-w-0 xl:items-start"
            data-panel={tabletPanel}>
            <div className="tablet-results-board min-w-0 space-y-3 xl:sticky xl:top-6 xl:self-start">
              <div ref={boardRef} id="analyzer-board" className="relative">
                <ScrabbleBoard
                  board={editor.board}
                  validationStatus={selected ? "valid" : "unchanged"}
                  moveScore={selected?.score ?? 0}
                  onCellClick={editor.clickCell}
                  onCellDrop={editor.dropTile}
                  onBoardTileDragStart={editor.setDraggedBoardKey}
                  onBoardTilePointerDown={(key, event) =>
                    editor.startPointerDrag({ kind: "board", key }, event)
                  }
                  canDragBoardTile={editor.isBoardTileEditable}
                  shouldSuppressClick={editor.consumeSuppressedClick}
                  dragState={editor.dragState}
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={editPosition}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-muted-foreground shadow-sm hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  <span>Edit position</span>
                </button>
              </div>
              <div className="rounded-2xl border border-border bg-card p-3 shadow-sm">
                <div className="flex min-w-0 flex-wrap items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Current rack
                    </p>
                    <RackTileRow
                      value={currentRack.join("")}
                      selectedIndex={editor.selectedRackIndex}
                      draggedIndex={editor.draggedRackIndex}
                      dragTarget={editor.dragState?.target}
                      ariaLabel={`Current rack: ${currentRack.join(" ")}`}
                      className="mt-2"
                      onPointerDown={(index, event) =>
                        editor.startPointerDrag({ kind: "rack", index }, event)
                      }
                      onSelectIndex={(index) => {
                        if (editor.consumeSuppressedClick()) return;
                        editor.setSelectedRackIndex(index);
                      }}
                      onDragStart={editor.setDraggedRackIndex}
                      onDragEnd={() => editor.setDraggedRackIndex(null)}
                      onMoveIndex={editor.moveRackTile}
                      onDropIndex={(index) => {
                        if (editor.draggedBoardKey)
                          editor.returnBoardTileToRack(
                            editor.draggedBoardKey,
                            index,
                          );
                        else if (editor.draggedRackIndex !== null)
                          editor.moveRackTile(editor.draggedRackIndex, index);
                      }}
                    />
                  </div>
                  <form
                    onSubmit={reanalyzeRack}
                    className="flex w-full min-w-0 items-end gap-2 sm:w-auto sm:flex-1 xl:basis-full xl:flex-none xl:w-full"
                  >
                    <label className="min-w-0 flex-1 text-xs font-semibold text-muted-foreground sm:max-w-48">
                      New rack
                      <RackInputTiles
                        value={rackInput}
                        onChange={(value) => {
                          setRackInput(value);
                          setRackError("");
                        }}
                        className="mt-1 h-9 text-sm"
                      />
                    </label>
                    <AnalyzerActionButtons
                      primaryLabel="Reanalyze"
                      primaryType="submit"
                      primaryBusy={reanalyzing}
                      onClear={clearBoard}
                      clearDisabled={reanalyzing}
                      clearLabel="Clear"
                      className="shrink-0"
                    />
                  </form>
                </div>
                {rackError && (
                  <p
                    role="alert"
                    className="mt-2 text-xs font-semibold text-destructive"
                  >
                    {rackError}
                  </p>
                )}
              </div>
            </div>
            <div className="tablet-results-suggestions w-full min-w-0 rounded-2xl border border-border bg-card p-3 shadow-sm">
              {data && (
                <AnalysisSuggestions
                  data={data}
                  compact={isTablet}
                  onSelect={selectMove}
                  onLoadPlacements={(dictionary, word) => {
                    const analysis = analyses.find(
                      (item) => item.dictionary === dictionary,
                    );
                    return analysis
                      ? loadWordPlacements(data, analysis, word)
                      : Promise.resolve([]);
                  }}
                  onFilterGroups={(filter: TargetedMoveFilter, { offset = 0, sort, isCurrent = () => true, preserveSelection = false } = {}) =>
                    requestAnalysis({
                      board: data.board,
                      rack: data.rack,
                      dictionaries: analyses.map(
                        (analysis) => analysis.dictionary,
                      ),
                      limitPerWordLength: 5,
                      allowInvalidBoardWords: dictionaryWarnings.length > 0,
                      filter,
                      groupOffset: offset,
                      groupSort: sort,
                    }).then((result) => {
                      if (offset === 0 && !preserveSelection && isCurrent()) setSelected(result.recommendation);
                      return getAnalysisComparisons(result);
                    })
                  }
                  onFilterCleared={() => setSelected(data.recommendation ?? null)}
                  onFilterRestored={setSelected}
                />
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
