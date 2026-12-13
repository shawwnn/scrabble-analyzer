import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

type Props = SVGProps<SVGSVGElement> & {
  count: number;
};

export default function TileBagIcon({ count, className, ...props }: Props) {
  const label = String(Math.max(0, Math.floor(count)));
  // The number is intentionally the focal point. Keep the mark compact while
  // giving 1-, 2-, and 3-digit counts a consistent readable footprint.
  const fontSize = label.length >= 3 ? 18 : label.length === 2 ? 22 : 27;
  const textLength = label.length > 1 ? 25 : undefined;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={cn("h-6 w-6 shrink-0", className)}
      focusable="false"
      aria-hidden="true"
      {...props}
    >
      <rect
        x="8"
        y="23"
        width="33"
        height="31"
        rx="4.5"
        fill="hsl(var(--card))"
        stroke="currentColor"
        strokeWidth="3.8"
      />
      <rect
        x="24"
        y="8"
        width="33"
        height="33"
        rx="4.5"
        fill="hsl(var(--background))"
        stroke="currentColor"
        strokeWidth="3.8"
      />
      <text
        x="40.5"
        y="24.5"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="currentColor"
        fontFamily="inherit"
        fontSize={fontSize}
        fontWeight="800"
        textLength={textLength}
        lengthAdjust={textLength ? "spacingAndGlyphs" : undefined}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {label}
      </text>
    </svg>
  );
}
