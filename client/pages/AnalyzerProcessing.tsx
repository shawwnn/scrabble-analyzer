import ProcessingProgress from "@/components/analyzer/ProcessingProgress";
import ProcessingSpinner from "@/components/analyzer/ProcessingSpinner";
import ProcessingStepper from "@/components/analyzer/ProcessingStepper";
import StageToast from "@/components/analyzer/StageToast";
import { useAnalyzerProcessing } from "@/hooks/useAnalyzerProcessing";
import { PROCESSING_STAGES } from "@/lib/analyzer-processing";

export default function AnalyzerProcessing() {
  const activeIndex = useAnalyzerProcessing();
  const total = PROCESSING_STAGES.length;

  return (
    <div className="tablet-status-page space-y-6">
      <PageHeader
        eyebrow="Screenshot analysis"
        title="Processing screenshot"
        description="We are reading the board and preparing suggestions."
      />
      <section
        className={[
          "flex flex-col items-center gap-8 rounded-2xl border border-border bg-card",
          "px-2 py-10 text-center shadow-sm md:py-14",
        ].join(" ")}
      >
        <ProcessingSpinner />
        <div className="w-full max-w-xl rounded-2xl border border-border bg-background p-5 text-left shadow-sm md:p-6">
          <h2 className="mb-5 font-semibold">Processing steps</h2>
          <ProcessingStepper activeIndex={activeIndex} />
          <div className="mt-6 border-t border-border pt-5">
            <ProcessingProgress />
          </div>
        </div>
        {activeIndex < total && (
          <StageToast
            key={activeIndex}
            stage={PROCESSING_STAGES[activeIndex]}
            step={activeIndex + 1}
            total={total}
          />
        )}
      </section>
    </div>
  );
}
import PageHeader from "@/components/PageHeader";
