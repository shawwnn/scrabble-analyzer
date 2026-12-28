import "./global.css";

import { Toaster } from "@/components/ui/toaster";
import { createRoot } from "react-dom/client";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  MemoryRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import AppShell from "./components/AppShell";
import GameSetup from "./pages/GameSetup";
import OngoingGames from "./pages/OngoingGames";
import Game from "./pages/Game";
import History from "./pages/History";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import AnalyzerLayout from "./components/analyzer/AnalyzerLayout";
import AnalyzerUpload from "./pages/AnalyzerUpload";
import AnalyzerReview from "./pages/AnalyzerReview";
import AnalyzerProcessing from "./pages/AnalyzerProcessing";
import AnalyzerResults from "./pages/AnalyzerResults";
import AnalyzerError from "./pages/AnalyzerError";
import SingleTurnReferences from "./pages/SingleTurnReferences";
import AnalyzerManual from "./pages/AnalyzerManual";
import MultiTurnReferences from "./pages/MultiTurnReferences";
import AnalyzerHome from "./pages/AnalyzerHome";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { ThemeProvider } from "next-themes";
import FloatingWorkspace from "@/components/FloatingWorkspace";
import WorkspaceShell, {
  WorkspacePagePicker,
} from "@/components/WorkspaceShell";
import {
  initialWorkspacePath,
  isWorkspaceFrame,
} from "@/lib/floating-workspace";

function ReferenceRedirect({
  destination,
}: {
  destination: "single-turn" | "multi-turn";
}) {
  const location = useLocation();
  return (
    <Navigate
      to={{
        pathname: `/analyzer/references/${destination}`,
        search: location.search,
      }}
      replace
    />
  );
}

function SignedInReference({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <>{children}</> : <Navigate to="/analyzer" replace />;
}

const queryClient = new QueryClient();

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
      console.error("Unable to register the service worker", error);
    });
  });
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={isWorkspaceFrame() ? <WorkspaceShell /> : <AppShell />}>
        {isWorkspaceFrame() && (
          <Route path="/workspace-picker" element={<WorkspacePagePicker />} />
        )}
        <Route path="/" element={<Navigate to="/analyzer" replace />} />
        <Route path="/analyzer" element={<AnalyzerLayout />}>
          <Route index element={<AnalyzerHome />} />
          <Route path="upload" element={<AnalyzerUpload />} />
          <Route
            path="references/single-turn"
            element={
              <SignedInReference>
                <SingleTurnReferences />
              </SignedInReference>
            }
          />
          <Route
            path="references/multi-turn"
            element={
              <SignedInReference>
                <MultiTurnReferences />
              </SignedInReference>
            }
          />
          <Route
            path="fixtures"
            element={<ReferenceRedirect destination="single-turn" />}
          />
          <Route
            path="references"
            element={<ReferenceRedirect destination="multi-turn" />}
          />
          <Route
            path="gameplay"
            element={<ReferenceRedirect destination="multi-turn" />}
          />
          <Route path="manual" element={<AnalyzerManual />} />
          <Route path="processing" element={<AnalyzerProcessing />} />
          <Route path="review" element={<AnalyzerReview />} />
          <Route path="results" element={<AnalyzerResults />} />
          <Route path="error" element={<AnalyzerError />} />
        </Route>
        <Route
          path="/new-game"
          element={<Navigate to="/games/new" replace />}
        />
        <Route path="/games" element={<OngoingGames />} />
        <Route path="/games/new" element={<GameSetup />} />
        <Route path="/games/:gameId" element={<Game />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:gameId" element={<Game />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      storageKey="scrabble-theme"
    >
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          {isWorkspaceFrame() ? (
            <MemoryRouter initialEntries={[initialWorkspacePath()]}>
              <AppRoutes />
            </MemoryRouter>
          ) : (
            <>
              <div id="workspace-background">
                <BrowserRouter>
                  <AppRoutes />
                </BrowserRouter>
              </div>
              <FloatingWorkspace />
            </>
          )}
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

createRoot(document.getElementById("root")!).render(<App />);
