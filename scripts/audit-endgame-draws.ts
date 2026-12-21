import { readFileSync, writeFileSync } from "node:fs";
import { drawableBagCount, playEndsWithEmptyRack } from "../shared/game-action-rules";
import { getTileBagPreviewCount } from "../client/lib/tile-bag-inventory";

const results: any[] = [];
for (let gameNumber = 1; gameNumber <= 3; gameNumber++) {
  const game = JSON.parse(readFileSync("docs/edge/endgame-fixtures/game-" + gameNumber + ".json", "utf8"));
  const snapshot = game.snapshot;
  const unseen = new Set<string>([...snapshot.bag, ...snapshot.racks.opponent].map(t => t.id));
  let physical = snapshot.bag.length;
  let userRack = snapshot.racks.user.length;
  let opponentRack = snapshot.racks.opponent.length;
  const findings: any[] = [];
  const turns: any[] = [];
  for (const turn of game.turns.filter(t => t.turnNumber >= snapshot.turnNumber)) {
    const count = turn.placements.length;
    const candidateCount = drawableBagCount(unseen.size, false);
    const preview = getTileBagPreviewCount({ candidateCount, activeRole: turn.player });
    const expectedDraw = Math.min(count, physical);
    const userRackEntryLimit = turn.player === "user" ? Math.min(Math.max(0, 7 - userRack), candidateCount) : 0;
    const currentDraw = turn.player === "user" ? Math.min(count, candidateCount) : null;
    const row = {
      turnNumber: turn.turnNumber, player: turn.player, tilesPlayed: count,
      physicalBagBefore: physical, unseenBefore: unseen.size, opponentRackBefore: opponentRack,
      currentPreview: preview, expectedDraw, currentUserDraw: currentDraw,
      currentUserRackEntryLimit: userRackEntryLimit,
    };
    if (currentDraw !== null && currentDraw !== expectedDraw) findings.push({ turnNumber: turn.turnNumber, issue: "excess-user-draw", actual: currentDraw, expected: expectedDraw });
    if (userRackEntryLimit > 0 && physical === 0) findings.push({ turnNumber: turn.turnNumber, issue: "unnecessary-rack-entry", actual: userRackEntryLimit, expected: 0 });
    if (preview !== physical) findings.push({ turnNumber: turn.turnNumber, issue: "preview-differs-from-physical", actual: preview, expected: physical });
    if (turn.player === "user") {
      for (const tile of turn.drawn) {
        if (!unseen.delete(tile.id)) throw Error("User draw missing from unseen inventory");
      }
      userRack = userRack - count + expectedDraw;
    } else {
      for (const tile of turn.placements) {
        if (!unseen.delete(tile.id)) throw Error("Opponent placement missing from unseen inventory");
      }
      opponentRack = opponentRack - count + expectedDraw;
    }
    physical -= expectedDraw;
    if (physical !== turn.bagAfter || unseen.size !== turn.unseenCount ||
      userRack !== turn.userRackCount || opponentRack !== turn.opponentRackCount) throw Error("Oracle mismatch");
    const actorRackAfter = turn.player === "user" ? userRack : opponentRack;
    const expectedEnd = physical === 0 && actorRackAfter === 0;
    const currentEnd = playEndsWithEmptyRack(unseen.size, turn.player === "user" ? actorRackAfter : null,
      turn.player === "opponent" && actorRackAfter === 0);
    row.expectedEnd = expectedEnd;
    row.currentEnd = currentEnd;
    if (expectedEnd && !currentEnd) findings.push({ turnNumber: turn.turnNumber, issue: "missed-game-end", actual: false, expected: true });
    turns.push(row);
  }
  results.push({ game: gameNumber, seed: game.seed, findings, turns });
}
const report = {
  model: "Projects current UI count functions and server draw formula onto the correct simulated history. Assumes bagEmptyConfirmed=false and no persisted opponent rack. After each turn the reference history is advanced with the correct physical draw, so later rows are independent checks.",
  results,
};
writeFileSync("docs/edge/endgame-fixtures/draw-audit.json", JSON.stringify(report, null, 2) + "\n");
for (const game of results) {
  console.log("Game " + game.game + ": " + game.findings.length + " discrepancies");
  for (const finding of game.findings) console.log("  turn " + finding.turnNumber + " " + finding.issue + " " + finding.actual + " vs " + finding.expected);
}
