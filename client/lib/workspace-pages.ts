import {
  BookOpen,
  Gamepad2,
  Grid2X2,
  History,
  Layers,
  LayoutGrid,
  ListChecks,
  Plus,
  ScanLine,
  Settings2,
  type LucideIcon,
} from "lucide-react";

export type WorkspacePage = {
  path: string;
  label: string;
  icon: LucideIcon;
  owner?: boolean;
};

export const workspacePages: WorkspacePage[] = [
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

export function workspacePageIcon(path: string): LucideIcon {
  const page = workspacePages.find((item) => item.path === path);
  if (page) return page.icon;
  if (path.startsWith("/games/")) return Gamepad2;
  if (path.startsWith("/history/")) return History;
  if (path === "/analyzer/results" || path === "/analyzer/review")
    return ListChecks;
  if (path === "/analyzer/processing" || path === "/analyzer/error")
    return ScanLine;
  return LayoutGrid;
}
