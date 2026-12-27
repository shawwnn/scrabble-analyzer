// Rebuild from development fixtures only. Requires Python 3 and Pillow.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { locateBoardAndRack } from "../client/lib/screenshot-scanner/geometry.ts";
import { extractBoardGlyph } from "../client/lib/screenshot-scanner/glyph.ts";
import { extractRackGlyph } from "../client/lib/screenshot-scanner/rack.ts";

export function readPixels(path) {
  const bytes = execFileSync("python3", ["-c", "from PIL import Image; import sys,struct; im=Image.open(sys.argv[1]).convert('RGBA'); sys.stdout.buffer.write(struct.pack('>II', *im.size)); sys.stdout.buffer.write(im.tobytes())", path], { maxBuffer: 32 * 1024 * 1024 });
  return { width: bytes.readUInt32BE(0), height: bytes.readUInt32BE(4), data: new Uint8ClampedArray(bytes.subarray(8)) };
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const ids = JSON.parse(readFileSync("screenshot-json/splits.json", "utf8")).development;
  const sources = { A:[2,"D11"], B:[2,"G6"], C:[2,"D12"], D:[2,"F8"], E:[1,"E10"], F:[5,"L6"], G:[2,"H8"], H:[4,"G11"], I:[4,"C3"], J:[8,"H5"], K:[2,"G4"], L:[2,"E9"], M:[5,"I7"], N:[1,"H9"], O:[2,"F6"], P:[1,"I10"], Q:[3,"B13"], R:[2,"D10"], S:[5,"L13"], T:[4,"C7"], U:[1,"H5"], V:[2,"D8"], W:[9,"E12"], X:[1,"F10"], Y:[9,"L4"], Z:[2,"C9"] };
  const images = new Map();
  for (const id of ids) {
    const image = readPixels(`screenshot-json/${id}-board-rack-screenshot.jpg`);
    images.set(id, { image, geometry: locateBoardAndRack(image), label: JSON.parse(readFileSync(`screenshot-json/${id}-board-rack-json.json`, "utf8")) });
  }
  const board = [];
  for (const [letter, [id, coordinate]] of Object.entries(sources)) {
    const sample = images.get(id);
    if (!sample || sample.label.board[coordinate]?.toUpperCase() !== letter) throw Error(`Bad source ${letter}: ${id} ${coordinate}`);
    board.push({ letter, mask: [...extractBoardGlyph(sample.image, sample.geometry, coordinate)] });
  }
  const rack = [];
  const counts = {};
  for (const { image, geometry, label } of images.values()) {
    if (geometry.rackSlots.length !== label.rack.length) throw Error("Rack geometry does not match label");
    [...label.rack].forEach((letter, index) => {
      if (letter === "?") return;
      rack.push({ letter, mask: [...extractRackGlyph(image, geometry.rackSlots[index])] });
      counts[letter] = (counts[letter] ?? 0) + 1;
    });
  }
  // Add a few board examples for letters with sparse rack examples.
  for (const { image, geometry, label } of images.values()) {
    for (const [coordinate, letter] of Object.entries(label.board)) {
      if ((counts[letter] ?? 0) >= 4) continue;
      rack.push({ letter, mask: [...extractBoardGlyph(image, geometry, coordinate)] });
      counts[letter] = (counts[letter] ?? 0) + 1;
    }
  }
  writeFileSync("client/lib/screenshot-scanner/templates.json", JSON.stringify({ board, rack }, null, 0) + "\n");
  console.log(`Generated ${board.length} board and ${rack.length} rack templates.`);
}
