import PageHeader from "@/components/PageHeader";
import ProcessingSpinner from "@/components/analyzer/ProcessingSpinner";
import { useAnalyzerProcessing } from "@/hooks/useAnalyzerProcessing";

export default function AnalyzerProcessing() {
  useAnalyzerProcessing();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Screenshot analysis"
        title="Reading your screenshot"
        description="Your screenshot is processed on this device."
      />
      <section
        role="status"
        aria-live="polite"
        className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 md:p-6"
      >
        <ProcessingSpinner />
        <div>
          <p className="font-semibold">Detecting board and rack tiles</p>
          <p className="mt-1 text-sm text-muted-foreground">The review will open when the scan is ready.</p>
        </div>
      </section>
    </div>
  );
}
