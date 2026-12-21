import { useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "@/components/PageHeader";
import ScrabbleTileLogo from "@/components/analyzer/ScrabbleTileLogo";
import UploadDropzone from "@/components/analyzer/UploadDropzone";
import { useObjectUrl } from "@/hooks/useObjectUrl";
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
  );
  const previewUrl = useObjectUrl(selectedFile);
  const [error, setError] = useState<string | null>(null);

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
    <div className="tablet-upload space-y-6">
      <PageHeader
        eyebrow="Screenshot analysis"
        title="Upload a board"
        description="Choose a clear board screenshot to start analysis."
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
    </div>
  );
}
