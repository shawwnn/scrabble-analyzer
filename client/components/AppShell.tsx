import { Menu, RefreshCw, ScanLine } from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import AuthButton from "@/components/auth/AuthButton";
import GuestModeNotice from "@/components/GuestModeNotice";
import { useAuth } from "@/auth/AuthProvider";
import BrandLockup from "@/components/BrandLockup";
import NavigationIcon from "@/components/NavigationIcon";
import { useIsTablet } from "@/hooks/use-tablet";
import { useWorkspaceDevice } from "@/lib/floating-workspace";
import {
  ensureGuestPracticeSession,
  touchGuestPracticeSession,
} from "@/lib/guest-practice-store";

const analyzerNav = [
  { to: "/analyzer/upload", label: "Analyze screenshot", end: false },
  { to: "/analyzer/manual", label: "Manual board", end: false },
];

const privateNav = [
  { to: "/games", label: "Ongoing Games", end: true },
  { to: "/games/new", label: "New Game", end: true },
  { to: "/history", label: "Game History", end: true },
];

const guestGameNav = [
  { to: "/games", label: "Ongoing Games", end: true },
  { to: "/games/new", label: "New Practice Game", end: true },
  { to: "/history", label: "Game History", end: true },
];

const referenceNav = [
  { to: "/analyzer/references/single-turn", label: "Single-Turn References" },
  { to: "/analyzer/references/multi-turn", label: "Multi-Turn References" },
];

const developerNav = [
  { to: "/settings", label: "Settings", end: true },
];

export type AppShellOutletContext = {
  setPageTitle: (title: string | null) => void;
};

function getPageTitle(pathname: string, isOwner: boolean): string {
  if (pathname === "/analyzer")
    return "Dashboard / Practice Hub / Analysis History";
  if (pathname === "/analyzer/manual") return "Manual board";
  if (pathname === "/analyzer/references/single-turn") return "Single-Turn References";
  if (pathname === "/analyzer/references/multi-turn") return "Multi-Turn References";
  if (pathname === "/analyzer/upload") return "Upload screenshot";
  if (pathname === "/analyzer/processing") return "Processing";
  if (pathname === "/analyzer/results") return "Analysis results";
  if (pathname === "/analyzer/error") return "Analysis error";
  if (pathname === "/games") return "Ongoing games";
  if (pathname === "/games/new")
    return isOwner ? "New game" : "New practice game";
  if (pathname.startsWith("/games/")) return "Ongoing game";
  if (pathname.startsWith("/history")) return "Game history";
  if (pathname === "/settings") return "Settings";
  return "Scrabble Analyzer";
}

export default function AppShell() {
  const isTablet = useIsTablet();
  const workspaceDevice = useWorkspaceDevice();
  const navigationButtonRef = useRef<HTMLButtonElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pageTitleOverride, setPageTitleOverride] = useState<{
    pathname: string;
    title: string;
  } | null>(null);
  const location = useLocation();
  const { user } = useAuth();
  const isManualAnalyzer = location.pathname === "/analyzer/manual";
  const hasPageHeader = [
    "/games", "/settings", "/analyzer/upload", "/analyzer/review",
    "/analyzer/processing", "/analyzer/error",
  ].includes(location.pathname);
  const mobileBreakpoint = "lg:hidden";
  const defaultPageTitle = getPageTitle(location.pathname, Boolean(user));
  const pageTitle =
    pageTitleOverride?.pathname === location.pathname
      ? pageTitleOverride.title
      : defaultPageTitle;

  const setPageTitle = useCallback(
    (title: string | null) => {
      setPageTitleOverride(
        title ? { pathname: location.pathname, title } : null,
      );
    },
    [location.pathname],
  );

  function refreshApp(): void {
    setRefreshing(true);
    window.setTimeout(() => window.location.reload(), 180);
  }

  useEffect(() => {
    document.title = `${pageTitle} | Scrabble Analyzer`;
  }, [pageTitle]);

  useEffect(() => {
    if (!isTablet || !mobileOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMobileOpen(false);
      navigationButtonRef.current?.focus();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isTablet, mobileOpen]);

  useEffect(() => {
    if (user) return;
    ensureGuestPracticeSession();
    const touch = () => {
      if (document.visibilityState === "visible") touchGuestPracticeSession();
    };
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    events.forEach((event) => window.addEventListener(event, touch));
    window.addEventListener("focus", touch);
    document.addEventListener("visibilitychange", touch);
    return () => {
      events.forEach((event) => window.removeEventListener(event, touch));
      window.removeEventListener("focus", touch);
      document.removeEventListener("visibilitychange", touch);
    };
  }, [user]);

  return (
    <div
      className={`min-h-screen bg-background text-foreground ${isTablet ? "tablet-shell" : ""} ${isManualAnalyzer ? "max-md:min-h-dvh" : ""}`}
    >
      <aside
        id="app-sidebar"
        aria-label="Sidebar navigation"
        data-open={mobileOpen}
        className={[
          "app-sidebar fixed inset-y-0 left-0 z-50 flex w-[min(16rem,calc(100vw-1rem))]",
          "flex-col bg-sidebar text-sidebar-foreground transition-transform lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="flex h-20 items-center justify-between border-b border-sidebar-border px-7">
          <BrandLockup onClick={() => setMobileOpen(false)} />
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-4 py-7" aria-label="Primary navigation">
          <div className="space-y-2">
            {analyzerNav.map(
              ({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex h-12 w-full items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${to === "/analyzer/upload" ? (isActive ? "border-amber-300 bg-amber-300 text-amber-950" : "border-amber-400/70 bg-amber-400/20 text-amber-200 hover:bg-amber-400/25") : isActive ? "border-sidebar-primary bg-sidebar-primary text-sidebar-primary-foreground shadow-lg shadow-sidebar-primary/20" : "border-sidebar-border bg-sidebar-accent text-sidebar-foreground/70 hover:border-sidebar-primary/60 hover:text-sidebar-primary"}`
                  }
                >
                  {to === "/analyzer/upload" && <ScanLine className="h-5 w-5 shrink-0 lg:hidden" aria-hidden="true" />}
                  <NavigationIcon path={to} />
                  {label}
                </NavLink>
              ),
            )}
            <div
              className={`${user ? "mt-6 border-t border-sidebar-border pt-6" : "mt-2"} space-y-2`}
            >
              {(user ? privateNav : guestGameNav).map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex h-12 w-full items-center rounded-xl border px-3 text-sm font-semibold transition-colors ${
                      isActive
                        ? "border-sidebar-primary bg-sidebar-primary text-sidebar-primary-foreground"
                        : "border-sidebar-border bg-sidebar-accent text-sidebar-foreground/70"
                    }`
                  }
                >
                  <NavigationIcon path={to} />
                  {label}
                </NavLink>
              ))}
            </div>
            {user && (
              <div className="mt-6 space-y-2 border-t border-sidebar-border pt-6">
                <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/45">
                  Gameplay References
                </p>
                {referenceNav.map(({ to, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex h-12 w-full items-center rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring ${isActive ? "border-sidebar-primary bg-sidebar-primary text-sidebar-primary-foreground" : "border-sidebar-border bg-sidebar-accent text-sidebar-foreground/70 hover:border-sidebar-primary/60 hover:text-sidebar-primary"}`
                    }
                  >
                    <NavigationIcon path={to} />
                    {label}
                  </NavLink>
                ))}
              </div>
            )}
            {user && (
              <div className="mt-6 space-y-2 border-t border-sidebar-border pt-6">
                <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/45">
                  Developer tools
                </p>
                {developerNav.map(({ to, label, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex h-12 w-full items-center rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${isActive ? "border-sidebar-primary bg-sidebar-primary text-sidebar-primary-foreground shadow-lg shadow-sidebar-primary/20" : "border-sidebar-border bg-sidebar-accent text-sidebar-foreground/70 hover:border-sidebar-primary/60 hover:text-sidebar-primary"}`
                    }
                  >
                    <NavigationIcon path={to} />
                    {label}
                  </NavLink>
                ))}
              </div>
            )}
            {!user && workspaceDevice && (
              <NavLink to="/settings" onClick={() => setMobileOpen(false)}
                className="flex h-12 w-full items-center rounded-xl border border-sidebar-border bg-sidebar-accent px-3 text-sm font-semibold text-sidebar-foreground/70">
                <NavigationIcon path="/settings" />
                Settings
              </NavLink>
            )}
          </div>
        </nav>
        <div className="border-t border-sidebar-border p-5">
          <AuthButton />
        </div>
      </aside>
      {mobileOpen && (
        <button
          className="app-nav-backdrop fixed inset-0 z-40 bg-black/30 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div className="app-shell-content min-w-0 lg:pl-64">
        <main
          className={`app-shell-main mx-auto w-full min-w-0 max-w-[1500px] ${isManualAnalyzer ? "max-md:flex max-md:min-h-dvh max-md:flex-col" : ""}`}
        >
          <header
            data-manual-pull-refresh-header={
              isManualAnalyzer ? "true" : undefined
            }
            className={`mb-2 flex items-center gap-3 md:mb-6 ${hasPageHeader ? "lg:hidden" : ""}`}
          >
            <button
              ref={navigationButtonRef}
              type="button"
              aria-label="Open navigation"
              aria-controls="app-sidebar"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className={`app-nav-toggle inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground shadow-sm hover:bg-muted hover:text-foreground ${mobileBreakpoint}`}
            >
              <Menu className="h-5 w-5" />
            </button>
            {hasPageHeader ? (
              <p className="min-w-0 text-2xl font-extrabold tracking-tight">{pageTitle}</p>
            ) : (
              <h1 className="min-w-0 text-2xl font-extrabold tracking-tight">{pageTitle}</h1>
            )}
            {isManualAnalyzer && (
              <button
                type="button"
                onClick={refreshApp}
                disabled={refreshing}
                aria-busy={refreshing}
                aria-label="Refresh app"
                title="Refresh app"
                className={`ml-auto hidden h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold shadow-sm disabled:cursor-wait lg:inline-flex ${refreshing ? "border border-primary bg-primary text-primary-foreground shadow-primary/20" : "border border-border bg-background text-muted-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary"}`}
              >
                {refreshing ? (
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/40 border-t-primary-foreground"
                  />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {refreshing ? "Refreshing…" : "Refresh app"}
                </span>
              </button>
            )}
          </header>
          <Outlet context={{ setPageTitle }} />
          {!user && <GuestModeNotice />}
        </main>
      </div>
    </div>
  );
}
