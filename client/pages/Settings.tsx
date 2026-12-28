import { Check, Layers, Moon, Palette, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import PageHeader from "@/components/PageHeader";
import { Switch } from "@/components/ui/switch";
import {
  setWorkspaceEnabled,
  useWorkspaceDevice,
  useWorkspaceEnabled,
} from "@/lib/floating-workspace";

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const workspaceAvailable = useWorkspaceDevice();
  const workspaceEnabled = useWorkspaceEnabled();

  return (
    <div className="tablet-settings mx-auto max-w-3xl space-y-8">
      <PageHeader
        eyebrow="Preferences"
        title="Choose your theme"
        description="Make Scrabble feel like yours."
      />
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-start gap-4">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <Palette className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-bold">Theme</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose how the app looks on your device.
            </p>
          </div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {[
            ["light", "Light mode", Sun],
            ["dark", "Dark mode", Moon],
          ].map(([value, label, Icon]) => (
            <button
              key={value as string}
              onClick={() => setTheme(value as "light" | "dark")}
              className={[
                "relative flex items-center gap-3 rounded-xl border p-4 text-left",
                theme === value
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40",
              ].join(" ")}
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-muted">
                <Icon className="h-4 w-4" />
              </span>
              <span>
                <b className="block text-sm">{label as string}</b>
                <small className="text-xs text-muted-foreground">
                  {value === "light" ? "Crisp and bright" : "Easy on the eyes"}
                </small>
              </span>
              {theme === value && (
                <Check className="ml-auto h-4 w-4 text-primary" />
              )}
            </button>
          ))}
        </div>
      </section>
      {workspaceAvailable && (
        <section className="rounded-2xl border border-border bg-card p-6">
          <div className="flex items-start gap-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <label htmlFor="floating-workspace-setting" className="font-bold">
                Floating workspace
              </label>
              <p
                id="floating-workspace-description"
                className="mt-1 text-sm text-muted-foreground"
              >
                Open another page from a movable bubble while keeping this page
                in place.
              </p>
            </div>
            <Switch
              id="floating-workspace-setting"
              aria-describedby="floating-workspace-description"
              checked={workspaceEnabled}
              onCheckedChange={setWorkspaceEnabled}
            />
          </div>
        </section>
      )}
      <p className="text-center text-xs text-muted-foreground">
        New annotated games check both NWL and CSW automatically.
      </p>
    </div>
  );
}
