import { downloadReferenceJson, serializePosition } from "@/lib/reference-export";
import { useUnsavedReference } from "@/hooks/useUnsavedReference";
import { nextReferenceId, referenceId } from "@shared/reference-rules";
import { authenticatedRequest } from "@/lib/authenticated-fetch";
import { useEffect, useRef, useState } from "react";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import BlankTileDialog from "@/components/BlankTileDialog";
import KeyboardTileStatus from "@/components/KeyboardTileStatus";
import MobileTilePicker from "@/components/MobileTilePicker";
import RackTileRow from "@/components/RackTileRow";
import JsonBoardLoader from "@/components/analyzer/JsonBoardLoader";
import { fixtureToBoard, type AnalyzerFixture } from "@/lib/analyzer-fixture";
import { useBoardEditor } from "@/hooks/useBoardEditor";
import { normalizeRack } from "@/lib/rack";
import ReferenceMobileActions from "@/components/ReferenceMobileActions";
import ReferenceQuickEditor, { type ReferencePanel } from "@/components/ReferenceQuickEditor";
import { Download, FileText, Pencil, ShieldCheck } from "lucide-react";
import ReferenceNotesEditor from "@/components/ReferenceNotesEditor";
import { validateReferenceNotes, type PlayType } from "@shared/reference-notes";
import { useReferenceAutosave } from "@/hooks/useReferenceAutosave";
import { referenceNetworkError, referenceSaveError } from "@/lib/reference-save-error";
import { useSearchParams } from "react-router-dom";

type FixtureListResponse = { fixtures: string[]; titles?: Record<string, string> };
type FixtureResponse = { name: string; fixture: AnalyzerFixture };

export default function SingleTurnReferences() {
  const [names, setNames] = useState<string[]>([]);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [isCreating, setIsCreating] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [titleEdited, setTitleEdited] = useState(false);
  const [suggestedWord, setSuggestedWord] = useState("");
  const [suggestedScore, setSuggestedScore] = useState("");
  const [foresightNote, setForesightNote] = useState("");
  const [reason, setReason] = useState("");
  const [playType, setPlayType] = useState<PlayType | "">("");
  const [selected, setSelected] = useState("");
  const [reviewFilter, setReviewFilter] = useState("all");
  const [searchParams, setSearchParams] = useSearchParams();
  const [fixture, setFixture] = useState<AnalyzerFixture | null>(null);
  const editor = useBoardEditor(true);
  const {
    board: editedBoard, rack: editedRack, editRack: setEditedRack,
    selectedLetter, setSelectedLetter, selectedRackIndex, setSelectedRackIndex,
    draggedRackIndex, setDraggedRackIndex, setDraggedBoardKey,
    load: loadEditor, clickCell, dropTile,
  } = editor;
  const [captured, setCaptured] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<ReferencePanel>(null);
  const skipReload = useRef<string | null>(null);

  useEffect(() => {
    fetch(`/api/fixtures?status=${reviewFilter}`)
      .then((response) => response.json() as Promise<FixtureListResponse>)
      .then(({ fixtures, titles: nextTitles }) => {
        setNames(fixtures);
        setTitles(nextTitles ?? {});
        const requested = searchParams.get("fixture");
        const initial = requested && fixtures.includes(requested) ? requested : fixtures[0] ?? "";
        setSelected(initial);
        if (initial && initial !== requested) setSearchParams({ fixture: initial }, { replace: true });
      })
      .catch(() => setError("Unable to load fixtures."));
  }, [reviewFilter, searchParams, setSearchParams]);

  useEffect(() => {
    if (!selected) return;
    if (skipReload.current === selected) {
      skipReload.current = null;
      return;
    }
    setFixture(null);
    fetch(`/api/fixtures/${selected}`)
      .then((response) => response.json() as Promise<FixtureResponse>)
      .then(({ fixture: nextFixture }) => {
        setFixture(nextFixture);
        setReason(nextFixture.reason ?? "");
        setForesightNote(nextFixture.foresight_note ?? "");
        setPlayType(nextFixture.play_type ?? "");
        setIsCreating(false);
        loadEditor(fixtureToBoard(nextFixture.occupied_tiles), (nextFixture.rack ?? []).join(""),
          { historyScope: selected });
        setCaptured(null);
        setSaveState("idle");
      })
      .catch(() => setError("Unable to load the selected fixture."));
  }, [selected]);

  const board = editedBoard;
  const dirty = isCreating
    ? Boolean(editedRack || Object.keys(editedBoard).length || titleEdited ||
      suggestedWord || suggestedScore || foresightNote || reason || playType)
    : Boolean(fixture && (
    JSON.stringify(editedBoard) !== JSON.stringify(fixtureToBoard(fixture.occupied_tiles)) ||
    editedRack !== (fixture.rack ?? []).join("") || reason !== (fixture.reason ?? "") ||
    foresightNote !== (fixture.foresight_note ?? "") || playType !== (fixture.play_type ?? "")
  ));
  useUnsavedReference(dirty);
  const suggestedTitle = normalizeRack(editedRack) || "New position";
  const title = titleEdited ? draftTitle : suggestedTitle;
  function startNewReference() {
    if (saveState === "saving") return;
    if (dirty && !window.confirm("Discard unsaved changes and start a new reference?")) return;
    setIsCreating(true);
    setFixture(null);
    setDraftTitle("");
    setTitleEdited(false);
    setSuggestedWord("");
    setSuggestedScore("");
    setForesightNote("");
    setReason("");
    setPlayType("");
    loadEditor({}, "", { historyScope: crypto.randomUUID() });
    setSaveState("idle");
  }
  function notesReady(): boolean {
    const message = validateReferenceNotes({ reason, foresight_note: foresightNote,
      play_type: playType || undefined });
    if (!message) return true;
    setError(message);
    setSaveState("error");
    return false;
  }
  async function saveNewReference() {
    if (!notesReady()) return;
    setSaveState("saving");
    setError(null);
    const id = nextReferenceId(referenceId(title, normalizeRack(editedRack).split("")), names);
    const occupied_tiles = serializePosition(editedBoard);
    try {
      const response = await authenticatedRequest("/api/fixtures", {
        method: "POST",
        body: JSON.stringify({
          id, title, occupied_tiles, rack: normalizeRack(editedRack).split(""),
          ...(suggestedWord && { user_suggested_best_word: {
            word: suggestedWord.toUpperCase(),
            ...(suggestedScore && { score: Number(suggestedScore) }),
          } }),
          ...(foresightNote && { foresight_note: foresightNote }),
          ...(reason && { reason }),
          ...(playType && { play_type: playType }),
        }),
      });
      if (!response.ok) throw await referenceSaveError(response);
      const created = await response.json() as FixtureResponse;
      editor.renameHistoryScope(id);
      skipReload.current = id;
      setFixture(created.fixture);
      setNames((current) => [...current, id].sort());
      setTitles((current) => ({ ...current, [id]: title }));
      setReviewFilter("all");
      setIsCreating(false);
      setSelected(id);
      setSearchParams({ fixture: id });
      setSaveState("saved");
    } catch (reason) {
      setError(referenceNetworkError(reason));
      setSaveState("error");
    }
  }
  function exportReference() {
    const document = {
      ...(fixture ?? {}), title: isCreating ? title : fixture?.title,
      reason, foresight_note: foresightNote, ...(playType && { play_type: playType }),
      occupied_tiles: serializePosition(editedBoard), rack: [...normalizeRack(editedRack)],
      reviewed: isCreating || dirty ? false : fixture?.reviewed ?? false,
    };
    downloadReferenceJson(`${isCreating ? referenceId(title) : selected}-board.json`, document);
  }
  const suggestion = fixture?.user_suggested_best_word;
  const suggestedMove = fixture?.user_suggested_best_move;

  async function refreshFixtureList(preferredSelection = selected): Promise<void> {
    const status = reviewFilter === "not-reviewed" ? "all" : reviewFilter;
    const response = await fetch(`/api/fixtures?status=${status}`);
    if (!response.ok) throw new Error("Fixture list refresh failed");
    const { fixtures, titles: nextTitles } = await response.json() as FixtureListResponse;
    setNames(fixtures);
    setTitles(nextTitles ?? {});
    const nextSelection = preferredSelection && fixtures.includes(preferredSelection) ? preferredSelection : fixtures[0] ?? "";
    setSelected(nextSelection);
    if (nextSelection) setSearchParams({ fixture: nextSelection }, { replace: true });
    if (reviewFilter === "not-reviewed") setReviewFilter("all");
  }

  async function captureCorrection() {
    setError(null);
    const occupied_tiles = serializePosition(editedBoard);
    const rack = normalizeRack(editedRack).split("");
    setSaveState("saving");
    try {
      const response = await authenticatedRequest(`/api/fixtures/${selected}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ occupied_tiles, rack, reviewed: true, reason,
          foresight_note: foresightNote, play_type: playType || undefined }),
      });
      if (!response.ok) throw new Error("Fixture save failed");
      const result = await response.json() as FixtureResponse;
      setFixture(result.fixture);
      loadEditor(fixtureToBoard(result.fixture.occupied_tiles), (result.fixture.rack ?? []).join(""),
        { preserveEditHistory: true });
      setCaptured(JSON.stringify(result.fixture, null, 2));
      try {
        await refreshFixtureList(selected);
      } catch {
        setError("Saved, but the fixture list could not refresh automatically.");
      }
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  async function saveDraftReference() {
    if (!fixture || fixture.reviewed) return;
    if (!notesReady()) return;
    setSaveState("saving");
    setError(null);
    try {
      const response = await authenticatedRequest(`/api/fixtures/${selected}/draft`, {
        method: "PUT",
        body: JSON.stringify({ ...fixture, occupied_tiles: serializePosition(editedBoard),
          rack: [...normalizeRack(editedRack)], reason, foresight_note: foresightNote,
          ...(playType && { play_type: playType }), revision: fixture.revision ?? 0 }),
      });
      if (!response.ok) throw await referenceSaveError(response);
      const result = await response.json() as FixtureResponse;
      setFixture(result.fixture);
      setSaveState("saved");
    } catch (reason) {
      setError(referenceNetworkError(reason));
      setSaveState("error");
    }
  }
  async function reopenAsDraft() {
    if (!fixture?.reviewed || !notesReady()) return;
    setSaveState("saving");
    setError(null);
    try {
      const response = await authenticatedRequest(`/api/fixtures/${selected}/draft`, {
        method: "PUT",
        body: JSON.stringify({ ...fixture, occupied_tiles: serializePosition(editedBoard),
          rack: [...normalizeRack(editedRack)], reason, foresight_note: foresightNote,
          play_type: playType || undefined, revision: fixture.revision ?? 0, reopen: true }),
      });
      if (!response.ok) throw await referenceSaveError(response);
      const result = await response.json() as FixtureResponse;
      setFixture(result.fixture);
      setSaveState("saved");
    } catch (reason) {
      setError(referenceNetworkError(reason));
      setSaveState("error");
    }
  }
  const draftSnapshot = JSON.stringify({ selected, editedBoard, editedRack, title, reason,
    foresightNote, playType, suggestedWord, suggestedScore });
  const flushDraft = useReferenceAutosave(draftSnapshot,
    dirty && (isCreating || fixture?.reviewed === false),
    isCreating ? saveNewReference : saveDraftReference);

  return (
    <div className="reference-mobile-editor space-y-6">
      <div className="reference-single-layout grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_280px]
        md:items-start xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="reference-board-stack flex min-w-0 items-center justify-center">
          <div className="scrabble-board-width flex min-w-0 flex-col gap-[8px]">
            <KeyboardTileStatus enabled={editor.keyboardHotkeysEnabled}
              armed={editor.keyboardBoardArmed} selectedLetter={selectedLetter}
              onToggle={editor.toggleKeyboardHotkeys} />
            <MobileTilePicker selectedLetter={selectedLetter} canUndo={editor.canUndo}
              onSelect={(letter) => { setSelectedLetter(letter); setSelectedRackIndex(null); }}
              onClear={() => setSelectedLetter("")} onUndo={editor.undoLastPlacement} />
            <JsonBoardLoader onLoad={(nextBoard, nextRack) => {
              loadEditor(nextBoard, nextRack, { recordEdit: true });
              setCaptured(null);
              setSaveState("idle");
              setError(null);
            }} />
            <div className="w-full min-w-0">
              <ScrabbleBoard board={board}
                onCellClick={(row, col) => { clickCell(row, col); setCaptured(null); }}
                onCellDrop={(row, col) => { dropTile(row, col); setCaptured(null); }}
                onBoardTileDragStart={setDraggedBoardKey}
                onBoardTilePointerDown={(key, event) =>
                  editor.startPointerDrag({ kind: "board", key }, event)}
                shouldSuppressClick={editor.consumeSuppressedClick} dragState={editor.dragState} />
              {fixture && <div className="mt-4 rounded-2xl border border-border bg-card p-3 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Current rack</p>
                <RackTileRow className="fixture-rack-row mt-2" value={editedRack}
                  selectedIndex={selectedRackIndex} draggedIndex={draggedRackIndex}
                  dragTarget={editor.dragState?.target}
                  onPointerDown={(index, event) => editor.startPointerDrag({ kind: "rack", index }, event)}
                  onSelectIndex={(index) => {
                    if (editor.consumeSuppressedClick()) return;
                    setSelectedRackIndex(index);
                  }}
                  onDragStart={setDraggedRackIndex} onDragEnd={() => setDraggedRackIndex(null)}
                  onMoveIndex={editor.moveRackTile}
                  onDropIndex={(index) => {
                    if (draggedRackIndex !== null) editor.moveRackTile(draggedRackIndex, index);
                  }} />
              </div>}
            </div>
          </div>
          {isCreating && <RackTileRow className="fixture-rack-row mt-2" value={editedRack}
            selectedIndex={selectedRackIndex} draggedIndex={draggedRackIndex}
            dragTarget={editor.dragState?.target}
            onPointerDown={(index, event) => editor.startPointerDrag({ kind: "rack", index }, event)}
            onSelectIndex={(index) => {
              if (editor.consumeSuppressedClick()) return;
              setSelectedRackIndex(index);
            }}
            onDragStart={setDraggedRackIndex} onDragEnd={() => setDraggedRackIndex(null)}
            onMoveIndex={editor.moveRackTile}
            onDropIndex={(index) => {
              if (draggedRackIndex !== null) editor.moveRackTile(draggedRackIndex, index);
            }} />}
        </div>
        <section className="min-w-0 space-y-4 overflow-x-hidden rounded-2xl border border-border bg-card p-4 shadow-sm md:sticky md:top-24 md:max-h-[calc(100vh-7rem)] md:overflow-y-auto">
          <button type="button" onClick={startNewReference}
            className="w-full rounded-lg bg-primary p-2 text-primary-foreground">
            Create Reference
          </button>
          {isCreating && <label className="block text-sm font-semibold">Reference name
            <input value={title} onChange={(event) => { setDraftTitle(event.target.value); setTitleEdited(true); }}
              className="mt-2 w-full rounded-lg border border-input p-2" />
          </label>}
          {isCreating && <label className="block text-sm font-semibold">Suggested word
            <input value={suggestedWord} onChange={(event) => setSuggestedWord(event.target.value)}
              className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
          </label>}
          {isCreating && <label className="block text-sm font-semibold">Suggested score
            <input type="number" min="0" value={suggestedScore}
              onChange={(event) => setSuggestedScore(event.target.value)}
              className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
          </label>}
          {fixture && <p className="rounded-lg bg-muted p-3 text-sm">
            Recorded suggestion: {suggestion?.word || suggestedMove?.type || "Not recorded"}
          </p>}
          {isCreating && <label className="block text-sm font-semibold">Rack tiles
            <input aria-label="Rack tiles" value={editedRack} onChange={(event) =>
              setEditedRack(normalizeRack(event.target.value))}
              className="mt-2 w-full rounded-lg border border-input p-2" />
          </label>}
          {isCreating && <div className="space-y-2">
            <label className="block">Suggested word
              <input value={suggestedWord} onChange={(event) => setSuggestedWord(event.target.value)}
                className="w-full rounded-lg border border-input p-2" />
            </label>
            <label className="block">Suggested score
              <input type="number" min="0" value={suggestedScore}
                onChange={(event) => setSuggestedScore(event.target.value)}
                className="w-full rounded-lg border border-input p-2" />
            </label>
          </div>}
          <div className="hidden lg:block">
            <ReferenceNotesEditor reason={reason} foresightNote={foresightNote} playType={playType}
              onReason={setReason} onForesightNote={(value) => {
                setForesightNote(value);
                if (!value.trim()) setPlayType("");
              }} onPlayType={setPlayType} />
          </div>
          {isCreating && <div className="rounded-lg border border-border p-3">
            <p>Draft preview · {title} · {Object.keys(editedBoard).length} board tiles</p>
            <p>Rack {editedRack || "empty"} · Unreviewed</p>
            <button type="button" onClick={() => void flushDraft()} disabled={saveState === "saving"}
              className="mt-2 rounded-lg bg-primary p-2 text-primary-foreground">Save draft</button>
          </div>}
          <label className="block text-sm font-semibold">Review status<select value={reviewFilter} onChange={(event) => setReviewFilter(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="all">All references</option><option value="reviewed">Reviewed</option><option value="not-reviewed">Not reviewed</option></select></label>
          <label className="block text-sm font-semibold">Position reference<select value={selected} onChange={(event) => { const next = event.target.value; setSelected(next); setSearchParams({ fixture: next }); }} className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" disabled={!names.length}>
            {!names.length && <option>Loading references…</option>}
            {names.map((name) => <option key={name} value={name}>{titles[name] || name}</option>)}
          </select></label>
          {(fixture || isCreating) && <button type="button" onClick={exportReference}
            className="w-full rounded-lg border border-primary p-2">Download JSON</button>}
          {dirty && <p role="status">Unsaved changes</p>}
          {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          {fixture && <>
            {fixture.reviewed && <button type="button" onClick={reopenAsDraft}
              disabled={saveState === "saving"} className="w-full rounded-lg border border-primary p-2">
              Reopen as draft
            </button>}
            <div className="rounded-xl bg-muted p-4"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recorded suggestion</p><p className="mt-2 text-lg font-bold">{suggestion?.word || suggestedMove?.type || "Not recorded"}</p>{suggestion?.score !== undefined && <p className="text-sm text-muted-foreground">{suggestion.score} points</p>}{suggestedMove?.tiles && <p className="text-sm text-muted-foreground">Tiles: {suggestedMove.tiles.join(" ")}</p>}{suggestion?.reason && <p className="mt-2 text-xs leading-5 text-muted-foreground">{suggestion.reason}</p>}</div>
            <div className="hidden lg:block"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Letter palette</p><div className="mt-2 flex flex-wrap gap-1">{[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "?"].map((letter) => <button type="button" key={letter} onClick={() => { setSelectedLetter(letter); setSelectedRackIndex(null); }} className={`grid h-8 w-8 place-items-center rounded-md border text-xs font-bold ${selectedLetter === letter && selectedRackIndex === null ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}>{letter}</button>)}</div></div>
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-3"><p className="text-xs font-semibold uppercase tracking-wider text-primary">Review this fixture</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Save the board and rack, mark this fixture reviewed, and refresh the fixture list automatically.</p><button type="button" onClick={captureCorrection} disabled={saveState === "saving" || !selected} aria-busy={saveState === "saving"} className="mt-3 w-full rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-wait disabled:opacity-60">{saveState === "saving" ? "Saving and refreshing…" : "Save & mark reviewed"}</button></div>
            {saveState === "saved" && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">Saved and fixture list refreshed.</p>}
            {saveState === "error" && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-700">Could not save this fixture. You can try again.</p>}
          </>}
        </section>
      </div>
      <BlankTileDialog open={Boolean(editor.wildcardKey)} onOpenChange={(open) => { if (!open) editor.setWildcardKey(null); }} onSelect={editor.chooseWildcardLetter} />
      <ReferenceMobileActions onPick={() => setMobilePanel("pick")}
        onRack={() => setMobilePanel("rack")}
        onUndo={editor.undoLastEdit} canUndo={editor.canUndoEdit} undoAfterNew
        onSave={() => void flushDraft()}
        onNew={startNewReference} saving={saveState === "saving"}
        saveDisabled={Boolean(fixture?.reviewed) || (!isCreating && !fixture)}
        status={saveState === "error" ? "Retry save" : saveState === "saving" ? "Saving" :
          dirty ? "Unsaved" : saveState === "saved" ? "Saved" : "Ready"}
        groups={[{ id: "reference-options", label: "Reference", description: "Edit or export this position",
          icon: FileText, actions: [
            { id: "reference-details", label: "Details and notes", icon: FileText,
              onSelect: () => setMobilePanel("details") },
            { id: "reference-download", label: "Download JSON", icon: Download, onSelect: exportReference },
            { id: "reference-review", label: "Save and mark reviewed", icon: ShieldCheck,
              disabled: !fixture || saveState === "saving", onSelect: captureCorrection },
            { id: "reference-reopen-draft", label: "Reopen as draft", icon: Pencil,
              disabled: !fixture?.reviewed || saveState === "saving", onSelect: reopenAsDraft },
          ] }]} />
      <ReferenceQuickEditor panel={mobilePanel} onClose={() => setMobilePanel(null)}
        rack={editedRack} onRack={(value) => setEditedRack(normalizeRack(value))}
        selectedLetter={selectedLetter} canUndo={editor.canUndo}
        onSelect={(letter) => { setSelectedLetter(letter); setSelectedRackIndex(null); }}
        onClear={() => setSelectedLetter("")} onUndo={editor.undoLastPlacement}
        details={<div className="space-y-4">
          <label className="block text-sm font-semibold">Show references
            <select value={reviewFilter} onChange={(event) => {
              if (saveState === "saving") return;
              if (dirty && !window.confirm("Discard unsaved changes and change the filter?")) return;
              setReviewFilter(event.target.value);
            }}
              className="mt-2 w-full rounded-lg border border-input bg-background p-3">
              <option value="all">All references</option>
              <option value="reviewed">Reviewed</option>
              <option value="not-reviewed">Not reviewed</option>
            </select>
          </label>
          {!isCreating && <label className="block text-sm font-semibold">Reference
            <select value={selected} onChange={(event) => {
              if (saveState === "saving") return;
              if (dirty && !window.confirm("Discard unsaved changes and open another reference?")) return;
              setSelected(event.target.value);
              setSearchParams({ fixture: event.target.value });
              setMobilePanel(null);
            }} className="mt-2 w-full rounded-lg border border-input bg-background p-3">
              {names.map((name) => <option key={name} value={name}>{titles[name] || name}</option>)}
            </select>
          </label>}
          {isCreating && <label className="block text-sm font-semibold">Reference name
            <input value={title} onChange={(event) => { setDraftTitle(event.target.value); setTitleEdited(true); }}
              className="mt-2 w-full rounded-lg border border-input bg-background p-3" />
          </label>}
          <ReferenceNotesEditor reason={reason} foresightNote={foresightNote} playType={playType}
            onReason={setReason} onForesightNote={(value) => {
              setForesightNote(value);
              if (!value.trim()) setPlayType("");
            }} onPlayType={setPlayType} />
          <KeyboardTileStatus enabled={editor.keyboardHotkeysEnabled} armed={editor.keyboardBoardArmed}
            selectedLetter={selectedLetter} onToggle={editor.toggleKeyboardHotkeys} />
          <JsonBoardLoader onLoad={(nextBoard, nextRack) => {
            loadEditor(nextBoard, nextRack, { recordEdit: true });
            setCaptured(null);
            setSaveState("idle");
            setError(null);
          }} />
        </div>} />
    </div>
  );
}
