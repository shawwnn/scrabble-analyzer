import { Link } from "react-router-dom";
import PageHeader from "@/components/PageHeader";
import UploadErrorNotice from "@/components/analyzer/UploadErrorNotice";
import { useSyncExternalStore } from "react";
import {
  getAnalysisError,
  getAnalysisErrorCode,
  subscribeToSelectedScreenshot,
} from "@/lib/analyzer-upload-store";

export default function AnalyzerError() {
  const detail = useSyncExternalStore(subscribeToSelectedScreenshot, getAnalysisError);
  const code = useSyncExternalStore(
    subscribeToSelectedScreenshot,
    getAnalysisErrorCode,
  );
  return (
    <div className="tablet-status-page space-y-6">
      <PageHeader
        eyebrow="Screenshot analysis"
        title="Analysis needs another try"
        description="The screenshot could not be processed yet."
      />
      <section
        className={[
          "flex flex-col items-center gap-8 rounded-2xl border border-border bg-card",
          "px-2 py-10 text-center shadow-sm md:py-14",
        ].join(" ")}
      >
        <div className="w-full max-w-xl">
          <UploadErrorNotice code={code} />
          {detail && <p className="mt-3 text-left text-sm">{detail}</p>}
        </div>
        <Link
          to="/analyzer/upload"
          className={[
            "rounded-xl bg-primary px-6 py-3 text-base font-bold text-primary-foreground",
            "shadow-lg shadow-primary/25 transition-colors hover:bg-primary/90",
          ].join(" ")}
        >
          Try again
        </Link>
        <Link to="/analyzer/manual" className="text-sm font-medium underline">Enter the board manually</Link>
      </section>
    </div>
  );
}
