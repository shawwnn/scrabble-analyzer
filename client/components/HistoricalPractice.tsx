import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import HistoricalRackEntry from "@/components/HistoricalRackEntry";
import HistoricalPracticeBoard from "@/components/HistoricalPracticeBoard";
import { Button } from "@/components/ui/button";
import type { historicalHintSource } from "@/lib/historical-hint-position";
import { useAuth } from "@/auth/AuthProvider";

type Source = NonNullable<ReturnType<typeof historicalHintSource>>;

export default function HistoricalPractice({ gameId, source, onExit }: {
  gameId: string;
  source: Source;
  onExit: () => void;
}) {
  const [rack, setRack] = useState(source.rack);
  const [revealed, setRevealed] = useState(false);
  const { user } = useAuth();
  const storageKey = `history-rack:v1:${user?.id ?? "guest"}:${gameId}:${source.turn.id}`;
  useEffect(() => {
    if (source.rack) return;
    try {
      const saved = sessionStorage.getItem(storageKey) ?? "";
      if (/^[A-Z?]{1,7}$/.test(saved)) setRack(saved);
    } catch { /* Storage is optional. */ }
  }, [source.rack, storageKey]);
  if (revealed) return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <h2 className="font-bold">Turn {source.turn.turnNumber} · Original result</h2>
      <p>{source.turn.actionType === "play" ? source.turn.words.join(", ") : source.turn.actionType}
        {" · "}{source.turn.score} pts</p>
      <ScrabbleBoard board={source.turn.boardAfter} />
      <Button variant="outline" onClick={onExit}><ArrowLeft /> Return to history</Button>
    </section>
  );
  if (!rack) return <HistoricalRackEntry turnNumber={source.turn.turnNumber} onExit={onExit} onStart={value => {
    try { sessionStorage.setItem(storageKey, value); } catch { /* Storage is optional. */ }
    setRack(value);
  }} />;
  return <HistoricalPracticeBoard gameId={gameId} source={source} rack={rack} entered={!source.rack}
    onExit={onExit} onReveal={() => setRevealed(true)} />;
}
