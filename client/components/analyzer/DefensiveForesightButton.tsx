import { ShieldAlert, Sparkles } from "lucide-react";

type Props = { busy: boolean; disabled: boolean; onRun: () => void };

export default function DefensiveForesightButton({
  busy,
  disabled,
  onRun,
}: Props) {
  return (
    <button
      type="button"
      data-action-id="defensive-foresight"
      onClick={onRun}
      disabled={busy || disabled}
      className="inline-flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-premium-tl px-3 text-sm font-bold text-white hover:bg-premium-dl disabled:opacity-60"
    >
      {busy ? (
        <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
      ) : (
        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{busy ? "Thinking…" : "Defensive Foresight"}</span>
    </button>
  );
}
