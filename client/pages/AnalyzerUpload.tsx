import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import PageHeader from "@/components/PageHeader";
import ScrabbleTileLogo from "@/components/analyzer/ScrabbleTileLogo";
import UploadDropzone from "@/components/analyzer/UploadDropzone";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsTablet } from "@/hooks/use-tablet";
import { PULL_REFRESH_THRESHOLD, usePullToRefresh } from "@/hooks/usePullToRefresh";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { validateScreenshot } from "@/lib/analyzer-upload";
import {
  getSelectedScreenshot,
  setSelectedScreenshot,
  subscribeToSelectedScreenshot,
} from "@/lib/analyzer-upload-store";

export default function AnalyzerUpload() {
  const navigate = useNavigate();
  const selectedFile = useSyncExternalStore(
    subscribeToSelectedScreenshot,
    getSelectedScreenshot,
    () => null,
  );
  const previewUrl = useObjectUrl(selectedFile);
  const [error, setError] = useState<string | null>(null);
  const [confirmRefresh, setConfirmRefresh] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile(1024);
  const isTablet = useIsTablet();
  const requestRefreshConfirmation = useCallback(() => setConfirmRefresh(true), []);
  const { distance, state } = usePullToRefresh({
    sectionRef,
    enabled: isMobile || isTablet,
    blocked: confirmRefresh,
    hasUnsavedChanges: Boolean(selectedFile),
    onConfirm: requestRefreshConfirmation,
  });

  const handleFileSelect = (file: File) => {
    const message = validateScreenshot(file);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setSelectedScreenshot(file);
    navigate("/analyzer/processing");
  };

  const handleRemove = () => {
    setError(null);
    setSelectedScreenshot(null);
  };

  return (
    <div ref={sectionRef} className="tablet-upload space-y-6">
      {distance > 0 && <div
        className="pointer-events-none flex items-end justify-center overflow-hidden"
        style={{ height: distance }}
        data-pull-refresh-state={state}
        role="status"
        aria-live="polite"
        aria-hidden={distance === 0}
      >
        <span className="flex items-center gap-2 pb-3 text-xs font-bold text-muted-foreground"
          style={{ opacity: Math.min(1, distance / PULL_REFRESH_THRESHOLD) }}>
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${state === "refreshing" ? "motion-safe:animate-spin text-primary" : state === "ready" ? "rotate-180 text-primary" : ""}`} />
          {state === "refreshing" ? "Refreshing…" : state === "ready" ? "Release to refresh" : "Pull to refresh"}
        </span>
      </div>}
      <PageHeader
        eyebrow="Screenshot analysis"
        title="Upload a board"
        description="Choose a clear board screenshot to start analysis. No sign-in is required."
      />
      <section
        className={[
          "flex flex-col items-center rounded-2xl border border-border bg-card",
          "px-2 py-6 text-center shadow-sm md:py-10",
        ].join(" ")}
      >
        <ScrabbleTileLogo />
        <div className="mt-10 flex w-full flex-col items-center gap-6">
          <UploadDropzone
            file={selectedFile}
            previewUrl={previewUrl}
            onFileSelect={handleFileSelect}
            onRemove={handleRemove}
          />
          {error && (
            <p
              role="alert"
              className={[
                "w-full max-w-2xl rounded-xl border border-destructive/40",
                "bg-destructive/10 px-4 py-3 text-left text-sm font-medium text-destructive",
              ].join(" ")}
            >
              {error}
            </p>
          )}
        </div>
      </section>
      <AlertDialog open={confirmRefresh} onOpenChange={setConfirmRefresh}>
        <AlertDialogContent className="w-[calc(100%-2rem)] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Refresh app?</AlertDialogTitle>
            <AlertDialogDescription>Reloading will discard the selected screenshot.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => window.location.reload()}>Refresh app</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
