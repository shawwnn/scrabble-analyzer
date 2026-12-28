import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getSelectedScreenshot, releaseScreenshot, setAnalysisError, setAnalysisResult } from "@/lib/analyzer-upload-store";
import { SCANNER_RELEASE_VALIDATED, positionToRequest, scanScreenshot } from "@/lib/screenshot-scanner/browser";
import { setScan } from "@/lib/screenshot-scanner/session";
import { initialAnalysis, loadInitialAnalysis } from "@/lib/initial-analysis";
import { screenshotTileInventory } from "@/lib/screenshot-review";

export function useAnalyzerProcessing() {
  const navigate = useNavigate();
  useEffect(() => {
    const file = getSelectedScreenshot();
    if (!file) { navigate("/analyzer/upload", { replace: true }); return; }
    const controller = new AbortController();
    let handedOff = false;
    void (async () => {
      try {
        const result = await scanScreenshot(file, controller.signal);
        if (controller.signal.aborted) return;
        setScan(result);
        if (SCANNER_RELEASE_VALIDATED && result.flags.length === 0 && screenshotTileInventory(result.position).valid) {
          const { board, rack } = positionToRequest(result.position);
          const analysis = await loadInitialAnalysis(initialAnalysis(board, rack));
          if (controller.signal.aborted) return;
          setAnalysisResult(analysis);
          setScan(null);
          releaseScreenshot();
          handedOff = true;
          navigate("/analyzer/results", { replace: true });
        } else {
          handedOff = true;
          navigate("/analyzer/review", { replace: true });
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        releaseScreenshot();
        setScan(null);
        setAnalysisError(error instanceof Error ? error.message : "Screenshot could not be read.", "IMAGE_NOT_RECOGNIZED");
        handedOff = true;
        navigate("/analyzer/error", { replace: true });
      }
    })();
    return () => {
      controller.abort();
      if (!handedOff) { releaseScreenshot(); setScan(null); }
    };
  }, [navigate]);
}
