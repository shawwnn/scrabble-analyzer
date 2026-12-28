import { useCallback, useEffect, useRef, useState } from "react";
import {
  type LucideIcon,
  ScanLine,
  Grid2X2,
  Gamepad2,
  Plus,
  History,
  BookOpen,
  Layers,
  Settings2,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import type { AppShellOutletContext } from "@/components/AppShell";
import GuestModeNotice from "@/components/GuestModeNotice";
import {
  initialWorkspacePath,
  requestWorkspacePage,
  WORKSPACE_PICKER_PATH,
} from "@/lib/floating-workspace";

export function workspaceTitle(path: string): string {
  if (path === "/analyzer/manual") return "Manual board";
  if (path === "/analyzer/upload") return "Upload screenshot";
  if (path === "/analyzer/processing") return "Processing";
  if (path === "/analyzer/results") return "Analysis results";
  if (path === "/analyzer/review") return "Review screenshot";
  if (path === "/analyzer/error") return "Analysis error";
  if (path === "/analyzer/references/single-turn")
    return "Single-Turn References";
  if (path === "/analyzer/references/multi-turn")
    return "Multi-Turn References";
  if (path === "/games") return "Ongoing games";
  if (path === "/games/new") return "New game";
  if (path.startsWith("/games/")) return "Ongoing game";
  if (path.startsWith("/history")) return "Game history";
  if (path === "/settings") return "Settings";
  return "Scrabble Analyzer";
}

type Page = { path: string; label: string; icon: LucideIcon; owner?: boolean };

const pages: Page[] = [
  { path: "/analyzer/upload", label: "Analyze screenshot", icon: ScanLine },
  { path: "/analyzer/manual", label: "Manual board", icon: Grid2X2 },
  { path: "/games", label: "Ongoing games", icon: Gamepad2 },
  { path: "/games/new", label: "New game", icon: Plus },
  { path: "/history", label: "Game history", icon: History },
  {
    path: "/analyzer/references/single-turn",
    label: "Single-Turn References",
    icon: BookOpen,
    owner: true,
  },
  {
    path: "/analyzer/references/multi-turn",
    label: "Multi-Turn References",
    icon: Layers,
    owner: true,
  },
  { path: "/settings", label: "Settings", icon: Settings2 },
];

export function WorkspacePagePicker({
  onSelect,
  showHeading = false,
}: {
  onSelect?: () => void;
  showHeading?: boolean;
}) {
  const { user } = useAuth();
  return (
    <section aria-label="Choose a page" className="space-y-4">
      {showHeading && <h2 className="text-xl font-bold">Choose a page</h2>}
      <div className="grid gap-2 sm:grid-cols-2">
        {pages
          .filter((page) => !page.owner || user)
          .map(({ path, label, icon: Icon }) => (
            <Link
              key={path}
              to={path}
              onClick={(event) => {
                event.preventDefault();
                onSelect?.();
                requestWorkspacePage(path);
              }}
              className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon
                className="h-5 w-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              {label}
            </Link>
          ))}
      </div>
    </section>
  );
}

export default function WorkspaceShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const [override, setOverride] = useState<{
    path: string;
    title: string;
  } | null>(null);
  const setPageTitle = useCallback<AppShellOutletContext["setPageTitle"]>(
    (title) => {
      setOverride(title ? { path: location.pathname, title } : null);
    },
    [location.pathname],
  );
  const isPicker = location.pathname === WORKSPACE_PICKER_PATH;
  const title = isPicker
    ? "Choose a page"
    : override?.path === location.pathname
      ? override.title
      : workspaceTitle(location.pathname);

  useEffect(() => {
    if (!pickerOpen) return;
    if (pageRef.current) pageRef.current.inert = true;
    pickerRef.current?.querySelector("a")?.focus();
    return () => {
      if (pageRef.current) pageRef.current.inert = false;
    };
  }, [pickerOpen]);

  useEffect(() => {
    window.parent.postMessage(
      {
        type: "scrabble-workspace-header",
        title,
        isPicker,
        canGoBack: !isPicker && location.pathname !== initialWorkspacePath(),
        pickerOpen,
      },
      window.location.origin,
    );
  }, [title, isPicker, location.pathname, pickerOpen]);

  useEffect(() => {
    const command = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== window.parent
      )
        return;
      if (
        event.data?.type === "scrabble-workspace-toggle-picker" &&
        !isPicker
      ) {
        setPickerOpen((current) => !current);
      }
      if (event.data?.type === "scrabble-workspace-back") {
        if (pickerOpen) setPickerOpen(false);
        else if (location.pathname === initialWorkspacePath())
          requestWorkspacePage(WORKSPACE_PICKER_PATH);
        else navigate(-1);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector(
          '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [data-vaul-drawer][data-state="open"]',
        )
      )
        return;
      if (pickerOpen) {
        event.preventDefault();
        setPickerOpen(false);
      } else {
        window.parent.postMessage(
          { type: "scrabble-workspace-collapse" },
          window.location.origin,
        );
      }
    };
    window.addEventListener("message", command);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("message", command);
      window.removeEventListener("keydown", escape);
    };
  }, [isPicker, location.pathname, navigate, pickerOpen]);

  return (
    <main className="app-shell-main mx-auto min-h-screen w-full min-w-0 bg-background text-foreground">
      {pickerOpen && !isPicker && (
        <div
          ref={pickerRef}
          role="dialog"
          aria-label="Choose a page"
          aria-modal="true"
          className="workspace-picker-overlay"
        >
          <div className="workspace-picker-content">
            <WorkspacePagePicker
              showHeading
              onSelect={() => setPickerOpen(false)}
            />
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="mt-4 min-h-10 rounded-lg px-3 text-sm font-semibold text-primary"
            >
              Return to page
            </button>
          </div>
        </div>
      )}
      <div ref={pageRef}>
        <Outlet context={{ setPageTitle }} />
        {!user && <GuestModeNotice />}
      </div>
    </main>
  );
}
