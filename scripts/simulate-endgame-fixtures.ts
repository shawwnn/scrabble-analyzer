import { mkdirSync, writeFileSync } from "node:fs";
import { createGrid } from "../server/lib/board";
import { loadDictionary } from "../server/lib/dictionary";
import { generateMoves } from "../server/lib/movegen";
import { validateMove, type Board } from "../server/game/rules";
import { standardTileDistribution, tilePoints } from "../shared/tiles";
import { formatCoordinate } from "../shared/coordinates";
import { getPremium } from "../shared/premiums";

type Tile = { id: string; letter: string; points: number };
type Placed = Tile & { row: number; col: number; assignedLetter: string };
type Player = "user" | "opponent";
const other = (player: Player): Player => player === "user" ? "opponent" : "user";
const out = "docs/edge/endgame-fixtures";
function randomFor(seed: number) {
  let n = seed >>> 0;
  return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
}
function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
}
function screenshotHtml(snapshot: any, seed: number) {
  const colors: Record<string, string> = { tw: "#bd5365", dw: "#e5a4aa", tl: "#528ba9", dl: "#9cc8d8", star: "#e5a4aa" };
  const cells = [];
  for (let r = 0; r < 15; r++) {
    cells.push('<div class="axis">' + (r + 1) + '</div>');
    for (let c = 0; c < 15; c++) {
      const tile = snapshot.board.find((t: Placed) => t.row === r && t.col === c);
      const premium = getPremium(r, c);
      cells.push(tile
        ? '<div class="cell tile">' + tile.assignedLetter + '<small>' + tile.points + '</small></div>'
        : '<div class="cell" style="background:' + (colors[premium] ?? "#e3e7ed") + '">' + (premium ? premium.toUpperCase() : "") + '</div>');
    }
  }
  const rack = snapshot.racks[snapshot.nextPlayer].map((t: Tile) => '<div class="tile racktile">' + t.letter + '<small>' + t.points + '</small></div>').join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}body{margin:0;background:#f1f4f8;color:#172333;font:16px system-ui,sans-serif;padding:24px}
  main{width:850px;margin:auto;background:white;padding:22px;border-radius:18px}h1{font-size:24px;margin:0 0 5px}p{margin:5px 0 12px;color:#46576a}
  .board{display:grid;grid-template-columns:24px repeat(15,1fr);grid-template-rows:22px repeat(15,43px);gap:3px}
  .axis{display:grid;place-items:center;font-size:11px;color:#526072}.cell,.tile{position:relative;display:grid;place-items:center;border-radius:4px;font-weight:700}
  .cell{font-size:10px;color:#344252}.tile{background:#f5db9d;border:1px solid #b59042;color:#292313;font-size:21px}
  small{position:absolute;bottom:1px;right:3px;font-size:9px}.rack{display:flex;gap:6px}.racktile{width:44px;height:45px}.stats{display:flex;gap:18px;margin:12px 0}.stats b{background:#e5eef6;padding:7px 10px;border-radius:8px}
  </style></head><body><main><h1>Endgame simulation · seed ${seed}</h1><p>Turn ${snapshot.turnNumber} · ${escapeHtml(snapshot.nextPlayer)} to play · simulated position</p>
  <div class="stats"><b>Physical bag ${snapshot.bag.length}</b><b>Unseen ${snapshot.unseenCount}</b><b>Opponent rack ${snapshot.racks.opponent.length}</b></div>
  <div class="board"><div></div>${Array.from({length:15},(_,i)=>'<div class="axis">'+String.fromCharCode(65+i)+'</div>').join("")}${cells.join("")}</div>
  <p><strong>Active rack · ${snapshot.nextPlayer}</strong></p><div class="rack">${rack}</div></main></body></html>`;
}
function simulate(seed: number, dictionary: ReturnType<typeof loadDictionary>) {
  const random = randomFor(seed);
  const tiles = Object.entries(standardTileDistribution).flatMap(([letter, count]) =>
    Array.from({ length: count }, (_, i) => ({ id: letter + "-" + i, letter, points: tilePoints[letter] })));
  const bag = shuffle(tiles, random);
  const initialBagOrder = [...bag];
  const racks: Record<Player, Tile[]> = { user: bag.splice(0, 7), opponent: bag.splice(0, 7) };
  const initialRacks = { user: [...racks.user], opponent: [...racks.opponent] };
  const grid = createGrid();
  const board: Placed[] = [];
  const turns: any[] = [];
  let player: Player = "user";
  let snapshot: any = null;
  function check() {
    const all = [...bag, ...racks.user, ...racks.opponent, ...board];
    if (all.length !== 100 || new Set(all.map(t => t.id)).size !== 100) throw Error("Tile conservation failed");
  }
  for (let turnNumber = 1; turnNumber <= 100; turnNumber++) {
    check();
    if (bag.length === 7 && !snapshot) {
      snapshot = {
        turnNumber, nextPlayer: player,
        board: board.map(t => ({ ...t, coordinate: formatCoordinate(t.row, t.col) })),
        racks: { user: [...racks.user], opponent: [...racks.opponent] },
        bag: [...bag], physicalBagCount: bag.length,
        unseenCount: bag.length + racks.opponent.length,
      };
    }
    if (snapshot && turns.length >= snapshot.turnNumber + 7) break;
    const rack = racks[player];
    let moves = generateMoves(grid.map(row => [...row]), dictionary, rack.map(t => t.letter));
    if (!snapshot && bag.length > 7) {
      const maxUsed = bag.length - 7;
      moves = moves.filter(m => m.rackTilesUsed <= maxUsed);
    }
    if (!moves.length) return null;
    // Favor strong moves while retaining seeded variation.
    moves.sort((a, b) => b.score - a.score || b.rackTilesUsed - a.rackTilesUsed);
    const move = moves[Math.floor(random() * Math.min(25, moves.length))];
    const placements: Placed[] = move.tiles.map(t => {
      const index = rack.findIndex(tile => tile.letter === (t.blank ? "?" : t.letter));
      if (index < 0) throw Error("Missing rack tile");
      return { ...rack.splice(index, 1)[0], row: t.row, col: t.col, assignedLetter: t.letter };
    });
    const pending: Board = Object.fromEntries(placements.map(t => [
      t.row + "," + t.col, { letter: t.assignedLetter, points: t.points, pending: true, ...(t.letter === "?" ? { wildcard: true } : {}) },
    ]));
    const stable: Board = Object.fromEntries(board.map(t => [
      t.row + "," + t.col, { letter: t.assignedLetter, points: t.points, pending: true, ...(t.letter === "?" ? { wildcard: true } : {}) },
    ]));
    const validation = validateMove(stable, pending);
    if (validation.status !== "valid" || !validation.words.every(w => dictionary.isWord(w))) {
      throw Error("Invalid generated move " + JSON.stringify(validation));
    }
    for (const t of placements) {
      grid[t.row][t.col] = { letter: t.assignedLetter, blank: t.letter === "?" };
      board.push(t);
    }
    const bagBefore = bag.length;
    const drawn = bag.splice(0, placements.length);
    rack.push(...drawn);
    check();
    turns.push({
      turnNumber, player, word: move.word, direction: move.direction,
      score: validation.score, words: validation.words,
      placements: placements.map(t => ({ ...t, coordinate: formatCoordinate(t.row, t.col) })),
      drawn, expectedDraw: drawn.length, bagBefore, bagAfter: bag.length,
      userRackCount: racks.user.length, opponentRackCount: racks.opponent.length,
      unseenCount: bag.length + racks.opponent.length,
    });
    if (!bag.length && !rack.length) break;
    player = other(player);
  }
  if (!snapshot || turns.length < snapshot.turnNumber + 2 || !turns.some(t => t.bagAfter === 0)) return null;
  return {
    seed, dictionary: "NWL2023", coordinateConvention: "row and col are zero-based; coordinate uses A-O and 1-15",
    scope: "Seeded simulated legal plays. Snapshot is immediately before the next turn with seven physical tiles left.",
    initialBagOrder, initialRacks, snapshot, turns,
  };
}
mkdirSync(out, { recursive: true });
const dictionary = loadDictionary("NWL2023");
const wanted = ["user", "opponent", null];
let count = 0;
for (let seed = 4101; seed < 4200 && count < 3; seed++) {
  const result = simulate(seed, dictionary);
  if (!result || (wanted[count] && result.snapshot.nextPlayer !== wanted[count])) continue;
  const name = "game-" + (count + 1);
  writeFileSync(out + "/" + name + ".json", JSON.stringify(result, null, 2) + "\n");
  writeFileSync(out + "/" + name + ".html", screenshotHtml(result.snapshot, seed));
  console.log(name, seed, result.snapshot.nextPlayer, "board", result.snapshot.board.length, "turn", result.snapshot.turnNumber);
  count++;
}
if (count !== 3) throw Error("Could not generate three qualifying games");
