import { CalendarDays, Search, Trash2, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { useIsTablet } from "@/hooks/use-tablet";
import DeleteGameDialog from "@/components/DeleteGameDialog";
import GameSummaryRow from "@/components/GameSummaryRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  deletePersistedGame,
  isPracticeGameId,
  listPersistedGames,
} from "@/lib/game-api";
import type { UserGameSummary } from "@shared/game";

export default function History() {
  const { user } = useAuth();
  const isTablet = useIsTablet();
  const [games, setGames] = useState<UserGameSummary[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserGameSummary | null>(
    null,
  );
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void listPersistedGames("completed")
      .then((nextGames) => {
        if (active) setGames(nextGames);
      })
      .catch((requestError) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load game history.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () =>
      games.filter((game) =>
        game.opponentName.toLowerCase().includes(query.toLowerCase()),
      ),
    [games, query],
  );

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

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <p className="text-sm font-semibold text-primary">Your record</p>
        <p className="mt-2 text-muted-foreground">
          Replay completed private annotation games turn by turn.
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border p-4 sm:p-5">
          <div>
            <h2 className="font-bold">Completed games</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {games.length} owner-only game{games.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search opponents"
              className="h-10 rounded-lg pl-9"
            />
          </div>
        </div>
        {loading && (
          <div className="p-10 text-center text-sm text-muted-foreground">
            Loading your game history…
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="m-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            {error}
          </div>
        )}
        {deleteError && (
          <div
            role="alert"
            className="m-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            {deleteError}
          </div>
        )}
        {!loading && !error && (
          <div className="tablet-game-list divide-y divide-border"
            role={isTablet ? "region" : undefined} aria-label={isTablet ? "Game history list" : undefined}
            tabIndex={isTablet ? 0 : undefined}>
            {filtered.map((game) => (
              <GameSummaryRow
                key={game.id}
                href={`/history/${game.id}`}
                avatar={<Trophy className="h-4 w-4" />}
                title={game.opponentName}
                badge={
                  <span
                    className={[
                      "hidden rounded-full bg-muted px-3 py-1 text-xs font-bold",
                      "text-muted-foreground sm:inline-flex",
                    ].join(" ")}
                  >
                    {endReasonLabel(game.endedReason)}
                  </span>
                }
                summary={
                  <>
                    You {game.userScore} – {game.opponentScore}{" "}
                    {game.opponentName}
                  </>
                }
                date={
                  <>
                    <CalendarDays className="mr-1 inline h-3 w-3" />
                    {formatCompletedAt(game.endedAt ?? game.updatedAt)}
                  </>
                }
                actions={
                  (user || isPracticeGameId(game.id)) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete game against ${game.opponentName}`}
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(game);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="sr-only">Delete game</span>
                    </Button>
                  )
                }
              />
            ))}
            {!filtered.length && (
              <div className="p-10 text-center text-sm text-muted-foreground">
                {games.length ? "No matches found." : "No completed games yet."}
              </div>
            )}
          </div>
        )}
      </div>
      <DeleteGameDialog
        open={Boolean(deleteTarget)}
        gameLabel={`the completed game against ${deleteTarget?.opponentName ?? "this opponent"}`}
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

function formatCompletedAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Recently completed"
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

function endReasonLabel(reason: UserGameSummary["endedReason"]) {
  if (reason === "resigned") return "Resigned";
  if (reason === "pass_deadlock") return "Four passes";
  if (reason === "empty_bag_and_rack") return "Rack emptied";
  return "Completed";
}
