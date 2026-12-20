import type { ForesightScenario } from "@shared/foresight";

function coordinate(row: number, col: number): string {
  return `${String.fromCharCode(65 + col)}${row + 1}`;
}

type Props = { scenario: ForesightScenario };

export function percentageLabel(probability: number): string {
  const percent = probability * 100;
  if (percent === 0) return "0%";
  if (percent < 0.01) return "<0.01%";
  return `${percent < 0.1 ? percent.toFixed(2) : percent.toFixed(1)}%`;
}

export function foresightProbabilityLabel(scenario: ForesightScenario): string {
  const probability = scenario.drawPathProbability;
  if (scenario.probabilityStatus === "unavailable")
    return "probability unavailable";
  if (probability === null) return "not available in bag";
  return percentageLabel(probability);
}

export default function ForesightScenarioSummary({ scenario }: Props) {
  const future = scenario.futureMove;
  return (
    <div className="space-y-1 rounded-lg border border-border bg-background/80 p-3 text-xs">
      <p>Squares use column then row. A blank can stand for a letter and scores zero.</p>
      {future && (
        <p>
          Next: <span className="font-semibold">{future.word}</span> ·{" "}
          {future.score} points at {coordinate(future.row, future.col)}{" "}
          {future.direction}
        </p>
      )}
      {future && (
        <p className="font-semibold text-primary">
          If unblocked, two turns could score {scenario.currentMove.score} +{" "}
          {future.score} = {scenario.projectedScore ?? "—"}
        </p>
      )}
      <details>
        <summary className="min-h-10 cursor-pointer py-2">Draws and assumptions</summary>
        <DrawEvidence scenario={scenario} />
      </details>
    </div>
  );
}

function DrawEvidence({ scenario }: Props) {
  const draw = scenario.favorableTiles.map((tile) => tile === "?" ? "blank" : tile);
  return (
    <>
      {draw.length > 0 && (
        <p>
          Draw {draw.join(" + ")} in a {scenario.refillCount}-tile refill · {foresightProbabilityLabel(scenario)}
        </p>
      )}
      {scenario.alternateDraws && (
        <p className="text-muted-foreground">
          Alternate draws for this square (chances can overlap){" "}
          {scenario.alternateDraws
            .map((option) => {
              const tiles = option.tiles
                .map((tile) => (tile === "?" ? "blank" : tile))
                .join(" + ");
              return `${tiles} · ${option.futureScore} points · ${percentageLabel(option.probability)}`;
            })
            .join("; ")}
          .
        </p>
      )}
      <p className="text-muted-foreground">
        Sampled seven-tile plays · {scenario.bingoMonitoring.horizontal} horizontal ·{" "}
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
    </>
  );
}
