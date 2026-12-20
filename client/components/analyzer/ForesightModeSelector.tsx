type Props = {
  mode: "offensive" | "defensive";
  onChange: (mode: "offensive" | "defensive") => void;
  defensiveEnabled?: boolean;
};

export default function ForesightModeSelector({
  mode,
  onChange,
  defensiveEnabled = true,
}: Props) {
  return (
    <div
      className="mb-2 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
      aria-label="Foresight mode"
    >
      {(["offensive", "defensive"] as const).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => onChange(value)}
          disabled={value === "defensive" && !defensiveEnabled}
          title={
            value === "defensive" && !defensiveEnabled
              ? "Defensive Foresight is disabled for this build."
              : undefined
          }
          aria-pressed={mode === value}
          className={`min-h-11 rounded-md px-2 py-1.5 text-sm font-bold capitalize ${
            mode === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
          }`}
        >
          {value}
        </button>
      ))}
    </div>
  );
}
