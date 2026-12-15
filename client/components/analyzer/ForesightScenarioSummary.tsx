import type { ForesightScenario } from "@shared/foresight";

function coordinate(row: number, col: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

type Props = { scenario: ForesightScenario };

function percentageLabel(probability: number): string {
  const percent = probability * 100;
  if (percent === 0) return "0%";
  if (percent < 0.01) return "<0.01%";
  return `${percent < 0.1 ? percent.toFixed(2) : percent.toFixed(1)}%`;
}

export function foresightProbabilityLabel(scenario: ForesightScenario): string {
  const probability = scenario.drawProbability;
  if (scenario.probabilityStatus === "unavailable")
    return "probability unavailable";
  if (probability === null) return "not available in bag";
  return percentageLabel(probability);
}

export default function ForesightScenarioSummary({ scenario }: Props) {
  const future = scenario.futureMove;
  return (
    <div className="space-y-1 rounded-lg border border-border bg-background/80 p-3 text-xs">
      {scenario.rankingScore !== null && (
        <p className="font-semibold text-primary">
          Expected future: {scenario.expectedFutureScore?.toFixed(1)} ·
          combined: {scenario.rankingScore.toFixed(1)}
        </p>
      )}
      {future && (
        <p>
          Next: <span className="font-semibold">{future.word}</span> ·{" "}
          {future.score} points at {coordinate(future.row, future.col)}{" "}
          {future.direction}
        </p>
      )}
      {future && (
        <p className="font-semibold text-primary">
          Potential two-turn points: {scenario.currentMove.score} +{" "}
          {future.score} = {scenario.projectedScore ?? "—"}
        </p>
      )}
      {future && (
        <p>
          Draw dependency: {scenario.requiredDrawCount} tile
          {scenario.requiredDrawCount === 1 ? "" : "s"}
          {scenario.missingLetters.length
            ? ` · needs ${scenario.missingLetters.join(", ")}`
            : " · all tiles available from leave"}
          {` · ${scenario.refillCount}-tile refill · ${foresightProbabilityLabel(scenario)}`}
        </p>
      )}
      {scenario.alternateDraws && (
        <p className="text-muted-foreground">
          Other draws for this same play:{" "}
          {scenario.alternateDraws
            .map((option) => {
              const tiles = option.tiles
                .map((tile) => (tile === "?" ? "blank" : tile))
                .join(", ");
              return `${tiles} · ${option.futureScore} points · ${percentageLabel(option.probability)}`;
            })
            .join("; ")}
          .
        </p>
      )}
      <p className="text-muted-foreground">
        Bingo monitor: {scenario.bingoMonitoring.horizontal} horizontal ·{" "}
        {scenario.bingoMonitoring.vertical} vertical
        {scenario.bingoMonitoring.routes.length
          ? ` · ${scenario.bingoMonitoring.routes
              .slice(0, 2)
              .map((route) => route.word)
              .join(", ")}`
          : " · no analyzed bingo route"}
      </p>
      <p className="text-muted-foreground">
        Opponent response:{" "}
        {scenario.responseStatus === "provided"
          ? `${scenario.interveningResponse?.word ?? "provided move"} included.`
          : "not modeled in this result."}
      </p>
      <p className="text-muted-foreground">{scenario.reason}</p>
    </div>
  );
}
