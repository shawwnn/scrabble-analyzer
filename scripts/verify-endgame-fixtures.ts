import { readFileSync } from "node:fs";
import { loadDictionary } from "../server/lib/dictionary";
import { validateMove, type Board } from "../server/game/rules";
import { formatCoordinate } from "../shared/coordinates";

const dictionary = loadDictionary("NWL2023");
const assert = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message);
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
for (let index = 1; index <= 3; index++) {
  const game = JSON.parse(readFileSync("docs/edge/endgame-fixtures/game-" + index + ".json", "utf8"));
  const bag = [...game.initialBagOrder];
  const racks = { user: bag.splice(0, 7), opponent: bag.splice(0, 7) };
  assert(same(racks, game.initialRacks), "Initial deal mismatch");
  const board: Board = {};
  const placed: any[] = [];
  let player: "user" | "opponent" = "user";
  let captured = false;
  for (const turn of game.turns) {
    assert(turn.player === player && turn.bagBefore === bag.length, "Turn or bag mismatch");
    if (turn.turnNumber === game.snapshot.turnNumber) {
      captured = true;
      assert(bag.length === 7 && same(bag, game.snapshot.bag), "Snapshot bag mismatch");
      assert(player === game.snapshot.nextPlayer && same(racks, game.snapshot.racks), "Snapshot rack mismatch");
      assert(same(placed.map(t => ({ ...t, coordinate: formatCoordinate(t.row, t.col) })), game.snapshot.board), "Snapshot board mismatch");
      assert(game.snapshot.unseenCount === bag.length + racks.opponent.length, "Snapshot unseen mismatch");
    }
    const pending: Board = {};
    for (const tile of turn.placements) {
      const rack = racks[player];
      const position = rack.findIndex(t => t.id === tile.id);
      assert(position >= 0 && same(rack[position], { id: tile.id, letter: tile.letter, points: tile.points }), "Tile missing from rack");
      rack.splice(position, 1);
      const key = tile.row + "," + tile.col;
      assert(!board[key] && !pending[key] && tile.coordinate === formatCoordinate(tile.row, tile.col), "Invalid placement");
      pending[key] = { letter: tile.assignedLetter, points: tile.points, pending: true, ...(tile.letter === "?" ? { wildcard: true } : {}) };
      const { coordinate: _coordinate, ...rest } = tile;
      placed.push(rest);
    }
    const validation = validateMove(board, pending);
    assert(validation.status === "valid" && validation.words.every(w => dictionary.isWord(w)), "Illegal move");
    assert(validation.score === turn.score && same(validation.words, turn.words), "Score or words mismatch");
    Object.assign(board, pending);
    const drawn = bag.splice(0, turn.placements.length);
    assert(same(drawn, turn.drawn) && turn.expectedDraw === drawn.length, "Draw order mismatch");
    racks[player].push(...drawn);
    assert(turn.bagAfter === bag.length && turn.userRackCount === racks.user.length &&
      turn.opponentRackCount === racks.opponent.length &&
      turn.unseenCount === bag.length + racks.opponent.length, "Count mismatch");
    player = player === "user" ? "opponent" : "user";
  }
  assert(captured, "Snapshot was not reached");
  console.log("game-" + index + ": verified " + game.turns.length + " turns");
}
