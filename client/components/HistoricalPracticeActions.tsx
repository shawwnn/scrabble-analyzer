import type { ReactNode } from "react";
import { Eye, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function HistoricalPracticeActions({ controls, onReset, onReveal }: {
  controls: ReactNode;
  onReset: () => void;
  onReveal: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {controls}
      <Button variant="outline" onClick={onReset}><RotateCcw /> Reset</Button>
      <Button variant="outline" onClick={onReveal}><Eye /> Reveal original</Button>
    </div>
  );
}
