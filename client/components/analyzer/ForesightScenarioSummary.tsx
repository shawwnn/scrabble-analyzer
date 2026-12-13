import type { ForesightScenario } from "@shared/foresight";

function coordinate(row: number, col: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

type Props = { scenario: ForesightScenario };

export default function ForesightScenarioSummary({ scenario }: Props) {
  const future = scenario.futureMove;
  const probability = scenario.drawProbability;
  const probabilityLabel =
    scenario.probabilityStatus === "unavailable"
      ? "probability unavailable"
      : probability === null
        ? "0.0%"
        : `${(probability * 100).toFixed(1)}%`;
  return (
    <div className="space-y-1 rounded-lg border border-border bg-background/80 p-3 text-xs">
      <p className="font-bold">
        Current: {scenario.currentMove.word} · {scenario.currentMove.score} points
      </p>
      <p className="text-muted-foreground">
        Leave: {scenario.currentMove.leftoverRack.join("") || "empty"}
      </p>
      <p>
        Draw: <span className="font-semibold">{scenario.favorableTiles.length ? scenario.favorableTiles.join(", ") : "No draw required"}</span>
        {scenario.favorableTiles.length ? ` · ${probabilityLabel}` : ""}
      </p>
      {scenario.rankingScore !== null && (
        <p className="font-semibold text-primary">
          Expected future: {scenario.expectedFutureScore?.toFixed(1)} · combined: {scenario.rankingScore.toFixed(1)}
        </p>
      )}
      {future && (
        <p>
          Next: <span className="font-semibold">{future.word}</span> · {future.score} points at {coordinate(future.row, future.col)} {future.direction}
        </p>
      )}
      <p className="text-muted-foreground">
        Bingo monitor: {scenario.bingoMonitoring.horizontal} horizontal · {scenario.bingoMonitoring.vertical} vertical
        {scenario.bingoMonitoring.routes.length ? ` · ${scenario.bingoMonitoring.routes.slice(0, 2).map((route) => route.word).join(", ")}` : " · no analyzed bingo route"}
      </p>
      <p className="text-muted-foreground">
        Opponent response: {scenario.responseStatus === "provided" ? `${scenario.interveningResponse?.word ?? "provided move"} included.` : "not modeled in this result."}
      </p>
      <p className="text-muted-foreground">{scenario.reason}</p>
    </div>
  );
}
