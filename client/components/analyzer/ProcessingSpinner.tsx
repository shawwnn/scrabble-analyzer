export default function ProcessingSpinner() {
  return (
    <span
      aria-hidden="true"
      className="h-8 w-8 shrink-0 rounded-full border-[3px] border-muted border-t-primary motion-safe:animate-spin"
    />
  );
}
