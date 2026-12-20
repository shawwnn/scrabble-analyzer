import { useState } from "react";
import type { ForesightDrawPlay } from "@shared/foresight";
import { percentageLabel } from "./ForesightScenarioSummary";

export default function ForesightDrawPlays({ plays }: { plays: ForesightDrawPlay[] }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(6);
  const matches = plays.filter((play) => play.word.includes(query.trim().toUpperCase()));
  return (
    <div className="space-y-2 py-2 text-xs">
      <p>Draw all tiles shown together. Chances can overlap. Scores assume the square stays open.</p>
      {plays.length > 6 && (
        <input
          type="search" aria-label="Filter next words" placeholder="Find a next word"
          className="min-h-11 w-full rounded-md border bg-background px-3 text-base"
          value={query} onChange={(event) => {
            setQuery(event.target.value);
            setLimit(6);
          }}
        />
      )}
      {!matches.length && <p>No matching play in these checks.</p>}
      {matches.slice(0, limit).map(({ word, score, draw, probability, row, col, direction }) => (
        <div key={`${word}-${row}-${col}-${direction}`} className="border-t pt-2">
          <strong>{word} · {score} points</strong> at {String.fromCharCode(65 + col)}{row + 1} {direction}
          <p>Draw {draw.map((tile) => tile === "?" ? "blank" : tile).join(" + ")} · {percentageLabel(probability)}</p>
        </div>
      ))}
      {matches.length > limit && (
        <button type="button" className="min-h-11 w-full rounded-md border" onClick={() => setLimit(limit + 12)}>
          Show more ({matches.length - limit} remaining)
        </button>
      )}
    </div>
  );
}
