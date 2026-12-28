import {
  Gamepad2,
  Grid2X2,
  History,
  Layers,
  ListPlus,
  ScanLine,
  Settings,
  Files,
} from "lucide-react";

const icons = {
  "/analyzer/upload": ScanLine,
  "/analyzer/manual": Grid2X2,
  "/games": Gamepad2,
  "/games/new": ListPlus,
  "/history": History,
  "/analyzer/references/single-turn": Files,
  "/analyzer/references/multi-turn": Layers,
  "/settings": Settings,
};

export default function NavigationIcon({ path }: { path: string }) {
  const Icon = icons[path as keyof typeof icons];
  return Icon ? (
    <Icon className="hidden h-4 w-4 shrink-0 lg:block" aria-hidden="true" />
  ) : null;
}
