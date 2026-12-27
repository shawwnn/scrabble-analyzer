import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function HistoricalRackEntry({ turnNumber, onStart, onExit }: {
  turnNumber: number;
  onStart: (rack: string) => void;
  onExit: () => void;
}) {
  const [entry, setEntry] = useState("");
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <h2 className="font-bold">Practice turn {turnNumber}</h2>
      <p>The original rack is unavailable. Enter a practice rack to explore this board.</p>
      <form className="flex flex-wrap gap-2" onSubmit={event => {
        event.preventDefault();
        if (entry) {
          onStart(entry);
        }
      }}>
        <input aria-label="Practice rack" placeholder="Letters or ? for a blank" value={entry}
          onChange={event => setEntry(event.target.value.toUpperCase().replace(/[^A-Z?]/g, "").slice(0, 7))}
          className="min-h-11 rounded-lg border bg-background px-3" />
        <Button disabled={!entry} type="submit">Start practice</Button>
      </form>
      <Button variant="outline" onClick={onExit}>Return to history</Button>
    </section>
  );
}
