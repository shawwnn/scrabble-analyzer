import type { ReactNode } from "react";

type ScoreStripProps = {
  children: ReactNode;
};

export default function ScoreStrip({ children }: ScoreStripProps) {
  return (
    <div
      className="grid grid-cols-2 gap-2 sm:gap-3"
      role="group"
      aria-label="Game score"
    >
      {children}
    </div>
  );
}
