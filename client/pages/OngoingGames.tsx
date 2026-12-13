import { Clock3, Pin, PinOff, Plus, Search, Trash2, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import DeleteGameDialog from "@/components/DeleteGameDialog";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  deletePersistedGame,
  isPracticeGameId,
  listPersistedGames,
  setPersistedGamePin,
} from "@/lib/game-api";
import type { UserGameSummary } from "@shared/game";

type GameFilter = "all" | "user" | "opponent";

export default function OngoingGames() {
  const { user } = useAuth();
  const [games, setGames] = useState<UserGameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserGameSummary | null>(
    null,
  );
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pinLoadingId, setPinLoadingId] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [filter, setFilter] = useState<GameFilter>("all");
  const [query, setQuery] = useState("");

  const sortedGames = useMemo(() => {
    return [...games].sort((first, second) => {
      const pinOrder = Number(second.isPinned) - Number(first.isPinned);
      const turnOrder =
        Number(first.currentPlayerRole !== "user") -
        Number(second.currentPlayerRole !== "user");
      return (
        pinOrder ||
        turnOrder ||
        Date.parse(second.updatedAt) - Date.parse(first.updatedAt)
      );
    });
  }, [games]);

  const visibleGames = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return sortedGames.filter((game) => {
      const matchesFilter =
        filter === "all" || game.currentPlayerRole === filter;
      return (
        matchesFilter &&
        (!normalizedQuery ||
          game.opponentName.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [filter, query, sortedGames]);

  useEffect(() => {
    let active = true;
    void listPersistedGames("ongoing")
      .then((nextGames) => {
        if (active) setGames(nextGames);
      })
      .catch((requestError) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load ongoing games.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await deletePersistedGame(deleteTarget.id);
      setGames((currentGames) =>
        currentGames.filter((game) => game.id !== deleteTarget.id),
      );
      setDeleteTarget(null);
    } catch (requestError) {
      setDeleteError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to delete this game.",
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const togglePin = async (gameId: string, isPinned: boolean) => {
    const nextIsPinned = !isPinned;
    setPinError(null);
    setPinLoadingId(gameId);
    setGames((currentGames) =>
      currentGames.map((game) =>
        game.id === gameId ? { ...game, isPinned: nextIsPinned } : game,
      ),
    );
    try {
      const savedIsPinned = await setPersistedGamePin(gameId, nextIsPinned);
      setGames((currentGames) =>
        currentGames.map((game) =>
          game.id === gameId ? { ...game, isPinned: savedIsPinned } : game,
        ),
      );
    } catch (requestError) {
      setGames((currentGames) =>
        currentGames.map((game) =>
          game.id === gameId ? { ...game, isPinned } : game,
        ),
      );
      setPinError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update this pin.",
      );
    } finally {
      setPinLoadingId(null);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="Your games"
        title="Ongoing games"
        description="Resume an annotated game or start a new board."
        actions={
          <Button asChild className="h-11 rounded-xl">
            <Link to="/new-game">
              <Plus className="mr-2 h-4 w-4" /> New game
            </Link>
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/30 p-2">
        <div
          className="flex rounded-lg border border-border bg-background p-0.5"
          role="tablist"
          aria-label="Game filter"
        >
          {(["all", "user", "opponent"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-semibold",
                filter === value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground",
              )}
            >
              {value === "all"
                ? "All"
                : value === "user"
                  ? "Your turn"
                  : "Opponent turn"}
            </button>
          ))}
        </div>
        <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search opponents"
            aria-label="Search ongoing games"
            className="h-9 rounded-lg pl-9"
          />
        </label>
      </div>
      {loading && <LoadingState label="Loading your ongoing games…" />}
      {error && <ErrorState message={error} />}
      {pinError && <ErrorState message={pinError} />}
      {deleteError && <ErrorState message={deleteError} />}
      {!loading && !error && !games.length && <EmptyState />}
      {!loading && !error && visibleGames.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="divide-y divide-border">
            {visibleGames.map((game) => {
              const pinLabel = `${game.isPinned ? "Unpin" : "Pin"} game against ${game.opponentName}`;
              return (
                <article
                  key={game.id}
                  className={cn(
                    "group relative flex items-center gap-3 p-3 transition",
                    "hover:bg-muted/35 sm:gap-4 sm:px-4 sm:py-3.5",
                  )}
                >
                  <Link
                    to={`/games/${game.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 pr-20 sm:gap-4 sm:pr-24"
                  >
                    <div
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-full",
                        "bg-primary/10 text-sm font-bold text-primary sm:h-10 sm:w-10",
                      )}
                    >
                      {game.opponentName[0]?.toUpperCase() ?? "O"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <h2 className="truncate text-sm font-bold sm:text-base">
                          {game.opponentName}
                        </h2>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            game.currentPlayerRole === "user"
                              ? "bg-primary/15 text-primary"
                              : game.currentPlayerRole === "opponent"
                                ? "bg-secondary text-secondary-foreground"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {game.currentPlayerRole === "user"
                            ? "Your turn"
                            : game.currentPlayerRole === "opponent"
                              ? "Opponent turn"
                              : "Saved"}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        You {game.userScore} – {game.opponentScore}{" "}
                        {game.opponentName} · {game.turnCount} turn
                        {game.turnCount === 1 ? "" : "s"} saved
                      </p>
                    </div>
                    <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex">
                      <Clock3 className="h-3.5 w-3.5" />
                      {formatUpdatedAt(game.updatedAt)}
                    </span>
                    <span
                      className={cn(
                        "text-lg leading-none text-primary opacity-0 transition",
                        "group-hover:opacity-100 group-focus-within:opacity-100",
                      )}
                    >
                      →
                    </span>
                  </Link>
                  <div className="absolute right-3 top-2 flex items-center gap-1 sm:right-4 sm:top-3">
                    {user && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={pinLabel}
                        aria-pressed={game.isPinned}
                        title={game.isPinned ? "Unpin game" : "Pin game"}
                        disabled={pinLoadingId === game.id}
                        className={cn(
                          "h-8 w-8 rounded-lg",
                          game.isPinned
                            ? "text-primary hover:text-primary"
                            : "text-muted-foreground",
                        )}
                        onClick={() => void togglePin(game.id, game.isPinned)}
                      >
                        {game.isPinned ? (
                          <PinOff className="h-4 w-4" />
                        ) : (
                          <Pin className="h-4 w-4" />
                        )}
                      </Button>
                    )}
                    {(user || isPracticeGameId(game.id)) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete game against ${game.opponentName}`}
                        title="Delete game"
                        className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(game);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
      {!loading && !error && games.length > 0 && !visibleGames.length && (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No games match the current filter.
        </div>
      )}
      <DeleteGameDialog
        open={Boolean(deleteTarget)}
        gameLabel={`the game against ${deleteTarget?.opponentName ?? "this opponent"}`}
        loading={deleteLoading}
        error={deleteError}
        onOpenChange={(open) => {
          if (!open && !deleteLoading) setDeleteTarget(null);
        }}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}

function formatUpdatedAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Recently"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
      {label}
    </div>
  );
}
function ErrorState({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
    >
      {message}
    </div>
  );
}
function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-border p-10 text-center">
      <Users className="mx-auto h-8 w-8 text-muted-foreground/50" />
      <h2 className="mt-3 font-bold">No ongoing games yet</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Start a board-first annotation when you are ready.
      </p>
      <Button asChild variant="outline" className="mt-5 rounded-xl">
        <Link to="/new-game">Create a game</Link>
      </Button>
    </div>
  );
}
