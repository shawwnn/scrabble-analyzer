import type { PlacedTile } from "@shared/api";
import { tilePoints } from "@shared/tiles";

type TileFace = Pick<PlacedTile, "letter" | "blank">;

type Props = {
  tiles: TileFace[];
  compact?: boolean;
  singleLine?: boolean;
};

function tileToneClass(tile: TileFace): string {
  return tile.blank
    ? "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
    : "border-[#d6b477] bg-tile text-[#2e2d38]";
}

export default function UsedTiles({
  tiles,
  compact = false,
  singleLine = false,
}: Props) {
  if (!tiles.length) return <span className="text-muted-foreground">—</span>;

  const tileSizeClass = compact
    ? "h-5 w-5 min-w-5 rounded text-[11px]"
    : "h-8 w-8 min-w-8 rounded-md text-sm";
  const tilePointClass = compact
    ? "bottom-0 right-0 text-[5px]"
    : "bottom-0.5 right-0.5 text-[7px]";

  return (
    <div
      className={`flex ${singleLine ? "flex-nowrap overflow-hidden" : "flex-wrap"} ${compact ? "gap-0.5" : "gap-1"}`}
      aria-label={`Used tiles: ${tiles.map((tile) => tile.letter).join(" ")}`}
    >
      {tiles.map((tile, index) => (
        <span
          key={`${tile.letter}-${index}`}
          className={[
            "relative grid shrink-0 place-items-center border p-0",
            "font-extrabold leading-none shadow-sm",
            tileSizeClass,
            tileToneClass(tile),
          ].join(" ")}
        >
          {tile.letter}
          <small
            className={`absolute font-bold leading-none ${tilePointClass}`}
          >
            {tile.blank ? 0 : (tilePoints[tile.letter] ?? 0)}
          </small>
        </span>
      ))}
    </div>
  );
}
