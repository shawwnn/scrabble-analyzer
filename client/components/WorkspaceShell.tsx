import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  LayoutGrid,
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

function workspaceTitle(path: string): string {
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

export function WorkspacePagePicker({ onSelect }: { onSelect?: () => void }) {
  const { user } = useAuth();
  return (
    <section aria-label="Choose a page" className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Choose a page</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Open a page in your floating workspace.
        </p>
      </div>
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
  const isPicker = location.pathname === "/workspace-picker";
  const title = isPicker
    ? "Floating workspace"
    : override?.path === location.pathname
      ? override.title
      : workspaceTitle(location.pathname);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector(
          '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [data-vaul-drawer][data-state="open"]',
        )
      )
        return;
      window.parent.postMessage(
        { type: "scrabble-workspace-collapse" },
        window.location.origin,
      );
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);

  return (
    <main className="app-shell-main mx-auto min-h-screen w-full min-w-0 bg-background text-foreground">
      <header className="mb-4 flex items-center gap-2 border-b border-border pb-3">
        {!isPicker && (
          <button
            type="button"
            aria-label="Go back"
            title="Go back"
            onClick={() => {
              if (location.pathname === initialWorkspacePath())
                requestWorkspacePage(WORKSPACE_PICKER_PATH);
              else navigate(-1);
            }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h1>
        {!isPicker && (
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex h-10 shrink-0 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LayoutGrid className="h-4 w-4" /> Pages
          </button>
        )}
      </header>
      {pickerOpen && !isPicker && (
        <div className="mb-4 rounded-xl border border-border bg-background p-4">
          <WorkspacePagePicker onSelect={() => setPickerOpen(false)} />
          <button
            type="button"
            onClick={() => setPickerOpen(false)}
            className="mt-4 min-h-10 rounded-lg px-3 text-sm font-semibold text-primary"
          >
            Return to page
          </button>
        </div>
      )}
      <Outlet context={{ setPageTitle }} />
      {!user && <GuestModeNotice />}
    </main>
  );
}
