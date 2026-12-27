import { ArrowLeft } from "lucide-react";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import RackTileRow from "@/components/RackTileRow";
import BlankTileDialog from "@/components/BlankTileDialog";
import HistoricalPracticeActions from "@/components/HistoricalPracticeActions";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import type { historicalHintSource } from "@/lib/historical-hint-position";
import { useHistoricalPractice } from "@/hooks/useHistoricalPractice";

export default function HistoricalPracticeBoard({ gameId, source, rack, entered, onExit, onReveal }: {
  gameId: string;
  source: NonNullable<ReturnType<typeof historicalHintSource>>;
  rack: string;
  entered: boolean;
  onExit: () => void;
  onReveal: () => void;
}) {
  const compact = useIsMobile(1280);
  const { editor, hints } = useHistoricalPractice(gameId, source, rack);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Practice turn {source.turn.turnNumber} · {source.turn.playerName}</h2>
        <Button variant="outline" onClick={onExit}><ArrowLeft /> Return to history</Button>
      </div>
      <ScrabbleBoard board={source.board} pending={editor.board}
        onCellClick={(row, col) => { if (!source.board[`${row},${col}`]) editor.clickCell(row, col); }}
        shouldSuppressClick={editor.consumeSuppressedClick} dragState={editor.dragState} />
      <p className="text-xs font-semibold text-muted-foreground">
        {entered ? "Entered practice rack" : "Original rack"}
      </p>
      <RackTileRow value={editor.rack} selectedIndex={editor.selectedRackIndex} onSelectIndex={index => {
        editor.setSelectedLetter("");
        editor.setSelectedRackIndex(editor.selectedRackIndex === index ? null : index);
      }} />
      {hints.strip(compact)}
      <HistoricalPracticeActions controls={compact ? hints.button(false) : hints.desktop(false, false)}
        onReset={() => editor.load({}, rack)} onReveal={onReveal} />
      <BlankTileDialog open={Boolean(editor.wildcardKey)}
        onOpenChange={open => { if (!open) editor.setWildcardKey(null); }}
        onSelect={editor.chooseWildcardLetter} />
    </section>
  );
}
