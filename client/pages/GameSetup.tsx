import { useState, type ReactNode } from "react";
import { Check, Play, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import { createPersistedGame } from "@/lib/game-api";
import { useAuth } from "@/auth/AuthProvider";
import { useIsTablet } from "@/hooks/use-tablet";
import type { FirstPlayerRole } from "@shared/game";

export default function GameSetup() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isTablet = useIsTablet();
  const [opponentName, setOpponentName] = useState("Opponent");
  const [firstPlayer, setFirstPlayer] = useState<FirstPlayerRole>("user");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startGame = async () => {
    setCreating(true);
    setError(null);
    try {
      const game = await createPersistedGame({
        opponentName,
        firstPlayer,
      });
      navigate(`/games/${game.id}`);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to start this game.",
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className={`grid gap-5 pb-4 sm:gap-6 xl:grid-cols-[minmax(19rem,24rem)_minmax(0,1fr)] xl:grid-rows-[auto_1fr] ${isTablet ? "tablet-game-setup" : ""}`}>
      <section className="space-y-3 px-3 sm:px-0 xl:col-start-1 xl:row-start-1">
        <GameSetupControls tablet={isTablet}>
        <div className="hidden grid-cols-2 gap-2 md:grid md:gap-3">
          <PlayerPreview
            label="You"
            name="Your game"
            active={firstPlayer === "user"}
          />
          <PlayerPreview
            label="Opponent"
            name={opponentName.trim() || "Opponent"}
            active={firstPlayer === "opponent"}
          />
        </div>
        <div className="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <p className="text-sm font-bold">Set up on the board</p>
          </div>
          <div className="mt-3 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-2">
              <span>Dictionaries in use:</span>
              <span
                className={[
                  "rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5",
                  "text-[10px] font-bold tracking-wide text-sky-700",
                  "dark:border-sky-800 dark:bg-sky-950 dark:text-sky-300",
                ].join(" ")}
              >
                NWL2023
              </span>
              <span
                className={[
                  "rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5",
                  "text-[10px] font-bold tracking-wide text-teal-700",
                  "dark:border-teal-800 dark:bg-teal-950 dark:text-teal-300",
                ].join(" ")}
              >
                CSW2024
              </span>
            </div>
            <p className="mt-1 hidden md:block">
              Some words may not be in either list, but you can still continue.
            </p>
          </div>
          <label className="mt-4 block text-sm font-semibold">
            Opponent name
            <Input
              value={opponentName}
              onChange={(event) => setOpponentName(event.target.value)}
              maxLength={80}
              className="mt-2 h-11 rounded-xl"
            />
          </label>
          <div className="mt-4">
            <fieldset className="flex items-center gap-2 md:block">
              <legend className="shrink-0 text-sm font-semibold">
                First turn
              </legend>
              <div className="mt-0 grid min-w-0 flex-1 grid-cols-2 gap-2 md:mt-2 md:flex-none">
                <ChoiceButton
                  selected={firstPlayer === "user"}
                  onClick={() => setFirstPlayer("user")}
                >
                  You
                </ChoiceButton>
                <ChoiceButton
                  selected={firstPlayer === "opponent"}
                  onClick={() => setFirstPlayer("opponent")}
                >
                  Opponent
                </ChoiceButton>
              </div>
            </fieldset>
          </div>
        </div>
        </GameSetupControls>
      </section>

      <section
        className={[
          "rounded-2xl border border-border bg-card p-2 shadow-sm sm:p-4",
          "xl:col-start-2 xl:row-span-2 xl:row-start-1",
        ].join(" ")}
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Current board
            </p>
            <p className="text-sm font-bold">The game starts here</p>
          </div>
          <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
            Setup
          </span>
        </div>
        <ScrabbleBoard board={{}} />
      </section>

      <div className="sticky bottom-2 z-20 px-3 sm:static sm:px-0 xl:col-start-1 xl:row-start-2">
        {error && (
          <p
            role="alert"
            className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
          >
            {error}
          </p>
        )}
        <Button
          onClick={startGame}
          disabled={creating}
          className="h-12 w-full rounded-xl text-base font-extrabold shadow-lg sm:w-auto sm:px-7"
        >
          <Play className="h-4 w-4" />{" "}
          {creating ? "Starting…" : user ? "Start game" : "Start practice game"}
        </Button>
      </div>
    </div>
  );
}

function GameSetupControls({ tablet, children }: { tablet: boolean; children: ReactNode }) {
  if (!tablet) return <>{children}</>;
  return (
    <details className="rounded-2xl border border-border bg-card p-3 shadow-sm">
      <summary className="cursor-pointer text-sm font-bold">Game setup</summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}

function PlayerPreview({
  label,
  name,
  active,
}: {
  label: string;
  name: string;
  active: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-3 sm:p-4 ${active ? "border-primary/30 bg-primary/5" : "border-border bg-card"}`}
    >
      <div className="flex items-center gap-2">
        <div className="grid h-8 w-8 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
          {name[0]?.toUpperCase() ?? "?"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] text-muted-foreground">{label}</p>
          <p className="truncate text-sm font-semibold">{name}</p>
        </div>
        <strong className="text-xl text-muted-foreground">—</strong>
      </div>
    </div>
  );
}

function ChoiceButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={[
        "min-h-11 min-w-0 whitespace-nowrap rounded-lg border px-1 text-xs",
        "font-semibold transition min-[400px]:px-3 min-[400px]:text-sm",
        selected
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-background text-muted-foreground hover:bg-muted",
      ].join(" ")}
    >
      {selected && <Check className="mr-1 inline h-3.5 w-3.5" />}
      {children}
    </button>
  );
}
