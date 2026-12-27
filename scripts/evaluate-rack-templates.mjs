// Development-only leave-one-game-group-out rack comparison.
import { readFileSync } from "node:fs";
import { readPixels } from "./generate-screenshot-templates.mjs";
import { locateBoardAndRack } from "../client/lib/screenshot-scanner/geometry.ts";
import { extractBoardGlyph, matchBoardGlyph } from "../client/lib/screenshot-scanner/glyph.ts";
import { extractRackGlyph } from "../client/lib/screenshot-scanner/rack.ts";

const ids = JSON.parse(readFileSync("screenshot-json/splits.json")).development;
const samples = ids.map(id => {
  const image = readPixels(`screenshot-json/${id}-board-rack-screenshot.jpg`);
  const geometry = locateBoardAndRack(image);
  const label = JSON.parse(readFileSync(`screenshot-json/${id}-board-rack-json.json`));
  if (geometry.rackSlots.length !== label.rack.length) throw Error(`Rack geometry mismatch: ${id}`);
  return { id, board: Object.entries(label.board).map(([coordinate, letter]) => ({ letter, mask: extractBoardGlyph(image, geometry, coordinate) })),
    rack: [...label.rack].map((letter, i) => ({ letter, mask: extractRackGlyph(image, geometry.rackSlots[i]) })) };
});
// Shared board tiles identify known successive states. Merge transitively.
const groups = samples.map(s => [s]);
for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length;) {
  const related = groups[i].some(a => groups[j].some(b => {
    const aa = JSON.parse(readFileSync(`screenshot-json/${a.id}-board-rack-json.json`)).board;
    const bb = JSON.parse(readFileSync(`screenshot-json/${b.id}-board-rack-json.json`)).board;
    return Object.entries(aa).filter(([k,v]) => bb[k] === v).length >= 5;
  }));
  if (related) { groups[i].push(...groups[j]); groups.splice(j, 1); } else j++;
}
function normalize(mask) {
  let x0=20,y0=20,x1=-1,y1=-1;
  for(let y=0;y<20;y++)for(let x=0;x<20;x++)if(mask[y*20+x]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  if(x1<0)return mask;
  const scale=16/Math.max(x1-x0+1,y1-y0+1), out=new Uint8Array(400);
  const left=(20-(x1-x0+1)*scale)/2, top=(20-(y1-y0+1)*scale)/2;
  for(let y=0;y<20;y++)for(let x=0;x<20;x++){
    const sx=Math.floor((x-left)/scale+x0),sy=Math.floor((y-top)/scale+y0);
    if(sx>=x0&&sx<=x1&&sy>=y0&&sy<=y1)out[y*20+x]=mask[sy*20+sx];
  }
  return out;
}
for(const mode of ["cap2","all","normalized","combined"]) {
  let correct=0,total=0,wrongAccepted=0,flagged=0,exact=0;
  for(const group of groups){
    const training=groups.filter(g=>g!==group).flat();
    const templates=[],counts={};
    for(const sample of training.flatMap(s=>s.rack)){
      if(sample.letter==="?" || (mode==="cap2" && (counts[sample.letter]??0)>=2))continue;
      templates.push({letter:sample.letter,mask:mode==="normalized"?normalize(sample.mask):sample.mask});
      counts[sample.letter]=(counts[sample.letter]??0)+1;
    }
    for(const sample of training.flatMap(s=>s.board)){
      const count=counts[sample.letter]??0;
      if(mode==="combined" ? count<4 : count===0){
        templates.push({letter:sample.letter,mask:mode==="normalized"?normalize(sample.mask):sample.mask});
        counts[sample.letter]=count+1;
      }
    }
    for(const sample of group){
      let allCorrect=true;
      for(const tile of sample.rack){
        if(tile.letter==="?"){allCorrect=false;continue;}
        const m=matchBoardGlyph(mode==="normalized"?normalize(tile.mask):tile.mask,templates);
        total++; if(m.best===tile.letter)correct++;else allCorrect=false;
        if(!m.letter)flagged++;else if(m.letter!==tile.letter)wrongAccepted++;
      }
      if(allCorrect)exact++;
    }
  }
  console.log({mode,groups:groups.map(g=>g.map(s=>s.id)),correct,total,exact,images:samples.length,flagged,wrongAccepted});
}
