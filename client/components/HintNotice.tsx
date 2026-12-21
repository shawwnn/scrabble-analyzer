import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { CircleCheck, Lightbulb, TriangleAlert } from "lucide-react";
import type { HintNotice } from "@/hooks/useHintFeedback";

const palette = {
  hint: "bg-[#D7F7EF] [--hint-edge:#59BBA9] text-[#075F53] " +
    "dark:bg-[#263311] dark:[--hint-edge:#789C29] dark:text-[#D3FC77]",
  warning: "bg-[#FFF3D3] [--hint-edge:#E6B351] text-[#82420A] " +
    "dark:bg-[#36290E] dark:[--hint-edge:#A77924] dark:text-[#FFDA82]",
  success: "bg-[#DCF8E2] [--hint-edge:#6BCC8E] text-[#135D32] " +
    "dark:bg-[#103524] dark:[--hint-edge:#348E62] dark:text-[#83EDB1]",
};

function ClueText({ text }: { text: string }) {
  const [clue, label] = text.split(" · ");
  return (
    <span>
      {clue}
      {label && <small className="ml-2 inline-block rounded border border-current px-1">{label}</small>}
    </span>
  );
}

export function HintStrip({ notice, height }: { notice: HintNotice; height: string }) {
  const Icon = { hint: Lightbulb, warning: TriangleAlert, success: CircleCheck }[notice.tone];
  return (
    <div role="status" className={`hint-notice flex min-w-0 items-center gap-2 overflow-x-auto whitespace-nowrap
      rounded-xl border border-[color:var(--hint-edge)] px-3 text-xs font-semibold ${height} ${palette[notice.tone]}`}>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {notice.tone === "hint" ? <ClueText text={notice.text} /> : notice.text}
    </div>
  );
}

export function HintRecap({ clues, dismiss, restoreFocus }: {
  clues: string[];
  dismiss: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Drawer open onOpenChange={open => { if (!open) dismiss(); }}>
      <DrawerContent standard className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        onCloseAutoFocus={event => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DrawerHeader>
          <DrawerTitle>Unlocked hints</DrawerTitle>
          <DrawerDescription>Review your clues for this position.</DrawerDescription>
        </DrawerHeader>
        <ol className="list-decimal space-y-3 overflow-y-auto pl-6 text-sm" data-vaul-no-drag="">
          {clues.map((clue, index) => <li key={index}><ClueText text={clue} /></li>)}
        </ol>
        <button type="button" className="mt-4 min-h-11 rounded-xl bg-muted font-bold" onClick={dismiss}>
          Return to board
        </button>
      </DrawerContent>
    </Drawer>
  );
}
