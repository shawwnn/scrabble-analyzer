import { Anchor } from "lucide-react";
import { useHookDetector } from "@/hooks/useHookDetector";
import { HookDetectorSelection, HookDetectorSurface, HookDetectorTrigger } from "@/components/analyzer/HookDetector";
import { useBoardHints } from "@/hooks/useBoardHints";
import { gameHintPosition } from "@/lib/game-hint-position";
import { historicalHintSource } from "@/lib/historical-hint-position";
import HistoricalPractice from "@/components/HistoricalPractice";
import { analysisPositionKey } from "@/lib/shared-analysis-cache";
import { initialAnalysis } from "@/lib/initial-analysis";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Check,
  Clock3,
  Eye,
  Hand,
  Keyboard,
  ListChecks,
  LoaderCircle,
  Menu as MenuIcon,
  PackageOpen,
  RotateCcw,
  Settings2,
  Shuffle,
  Sparkles,
  Telescope,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";
import type { AppShellOutletContext } from "@/components/AppShell";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import BlankTileDialog from "@/components/BlankTileDialog";
import {
  DRAWER_EXPANDED_SNAP_POINT,
  DRAWER_SNAP_POINTS,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import MobileBoardActionBar, {
  type MobileBoardActionGroup,
} from "@/components/MobileBoardActionBar";
import DeleteGameDialog from "@/components/DeleteGameDialog";
import DictionaryWarningDialog from "@/components/DictionaryWarningDialog";
import KeyboardTileStatus from "@/components/KeyboardTileStatus";
import MobileTilePicker from "@/components/MobileTilePicker";
import TileSelectionPreview from "@/components/TileSelectionPreview";
import BagTilePicker from "@/components/game/BagTilePicker";
import TileBagIcon from "@/components/game/TileBagIcon";
import TypedRackSheet, {
  type RackEntryMode,
} from "@/components/game/TypedRackSheet";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ScrabbleBoard from "@/components/ScrabbleBoard";
import RackTileRow from "@/components/RackTileRow";
import GameAnalysisPanel from "@/components/game/GameAnalysisPanel";
import ForesightPanel from "@/components/analyzer/ForesightPanel";
import DefensiveForesightPanel from "@/components/analyzer/DefensiveForesightPanel";
import ForesightModeSelector from "@/components/analyzer/ForesightModeSelector";
import {
  isForesightBusy,
  type ForesightPanelStage,
} from "@/components/analyzer/foresight-panel-model";
import GameResultCard from "@/components/game/GameResultCard";
import GameHeader from "@/components/game/GameHeader";
import ScoreStrip from "@/components/game/ScoreStrip";
import LastMoveIndicator from "@/components/game/LastMoveIndicator";
import {
  moveKey,
  type ActiveSuggestionPlacement,
} from "@/lib/suggestion-groups";
import ReplayStateBanner from "@/components/game/ReplayStateBanner";
import TurnPager from "@/components/game/TurnPager";
import { usePointerDragDrop } from "@/hooks/usePointerDragDrop";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsTablet } from "@/hooks/use-tablet";
import { useAnalyzerWarmup } from "@/hooks/useAnalyzerWarmup";
import { useTileHotkeys, type TileHotkey } from "@/hooks/useTileHotkeys";
import { useTileSelectionPreview } from "@/hooks/useTileSelectionPreview";
import { useTurnNavigation } from "@/hooks/useTurnNavigation";
import { useExpandedForesight } from "@/hooks/useExpandedForesight";
import { useForesightModes } from "@/hooks/useSequentialForesightQueue";
import {
  deletePersistedGame,
  isPracticeGameId,
  loadPersistedGame,
  setPersistedGameBagState,
  setPersistedGameRack,
  submitGameAction,
  type PersistedGame,
} from "@/lib/game-api";
import { getGameStatusMessage } from "@/lib/game-status";
import {
  getUnseenCounts,
  moveHistory,
  opponentRack,
  replacementTiles,
  suggestions,
  validateMove,
  type BoardTile,
  type Tile,
} from "@/lib/game-data";
import {
  findPendingTileForLetter,
  findRackTileForLetter,
  getAnalysisRackLetters,
  getUnusedRackTiles,
} from "@/lib/game-rack";
import { normalizeRack } from "@/lib/rack";
import { boardToAnalysisInput } from "@/lib/analysis-input";
import {
  getSharedAnalysis,
  requestSharedAnalysis,
} from "@/lib/shared-analysis-cache";
import {
  requestDefensiveForesight,
  foresightStreamFailureResult,
  requestForesight,
} from "@/lib/foresight-api";
import type { ForesightQueueJob } from "@/lib/sequential-foresight-queue";
import { createDefensiveForesightRequest } from "@/lib/defensive-foresight-request";
import { createObservedDefensiveMove } from "@/lib/defensive-game-move";
import { createOngoingGameForesightTileState } from "@/lib/foresight-tile-state";
import { defensiveForesightEnabled } from "@/lib/foresight-feature-flags";
import { getTileBagPreviewCount } from "@/lib/tile-bag-inventory";
import { tilePoints } from "@shared/tiles";
import { drawableBagCount } from "@shared/game-action-rules";
import type { AnalyzeRequest, Move } from "@shared/api";
import type { ForesightResponse } from "@shared/foresight";
import type { DefensiveForesightResponse } from "@shared/foresight-defensive-contract";

type GameDragSource =
  | { kind: "rack"; id: string }
  | { kind: "pending"; key: string };
type PendingGameTile = BoardTile & { tileId: string };
type PersistedAction = Parameters<typeof submitGameAction>[1];
type RackCelebration = { tiles: Tile[]; addedTileIds: string[] };

function rackSignature(value: string): string {
  return [...normalizeRack(value)].sort().join("");
}

export default function Game() {
  const { gameId } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  if (
    gameId &&
    (isPracticeGameId(gameId) ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        gameId,
      ))
  ) {
    return (
      <PersistedActionGameShell
        gameId={gameId}
        readOnly={!user && !isPracticeGameId(gameId)}
      />
    );
  }
  return (
    <Navigate
      to={location.pathname.startsWith("/history/") ? "/history" : "/games"}
      replace
    />
  );
}

function PersistedGameShell({ gameId }: { gameId: string }) {
  const [game, setGame] = useState<PersistedGame | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadPersistedGame(gameId)
      .then((nextGame) => {
        if (active) setGame(nextGame);
      })
      .catch((requestError) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load this game.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [gameId]);

  if (loading)
    return (
      <div className="grid min-h-[50vh] place-items-center p-6 text-sm text-muted-foreground">
        Loading saved game…
      </div>
    );
  if (error || !game)
    return (
      <div className="space-y-4 p-4 sm:p-0">
        <Link to="/games" className="text-sm font-semibold text-primary">
          ← Back to games
        </Link>
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          {error ?? "Game not found."}
        </div>
      </div>
    );

  const user = game.players.find((player) => player.role === "user");
  const opponent = game.players.find((player) => player.role === "opponent");
  const currentPlayer = game.players.find(
    (player) => player.id === game.currentPlayerId,
  );
  const isCompleted = game.status === "completed";

  return (
    <div className="space-y-4 pb-6 sm:space-y-5">
      <GameHeader label={isCompleted ? "Game history" : "Ongoing game"} />
      <ScoreStrip>
        <ScoreCard
          name={user?.name ?? "You"}
          score={String(user?.score ?? 0)}
          label={currentPlayer?.role === "user" ? "Your turn" : "You"}
          active={currentPlayer?.role === "user"}
          side="start"
        />
        <ScoreCard
          name={opponent?.name ?? game.opponentName}
          score={String(opponent?.score ?? 0)}
          label={
            currentPlayer?.role === "opponent"
              ? `${opponent?.name ?? game.opponentName}'s turn`
              : "Opponent"
          }
          active={currentPlayer?.role === "opponent"}
          side="end"
        />
      </ScoreStrip>
      <section className="game-board-workspace rounded-2xl border-0 bg-transparent p-0 shadow-none sm:rounded-2xl sm:border sm:border-border sm:bg-card sm:p-4 sm:shadow-sm">
        <div className="hidden items-center justify-between gap-2 px-1 sm:flex sm:mb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isCompleted ? "Final board" : "Current board"}
            </p>
            <h1 className="hidden text-lg font-bold sm:block">
              {isCompleted ? "Review this game" : "Annotate the game"}
            </h1>
          </div>
          <span className="hidden rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground sm:inline-flex">
            {game.turns.length} turns saved
          </span>
        </div>
        <ScrabbleBoard board={game.board} />
        <div
          className="mt-2 hidden rounded-xl bg-muted/60 px-3 py-2 text-xs leading-5 text-muted-foreground sm:block"
          aria-live="polite"
        >
          {isCompleted
            ? "This saved game is ready for turn-by-turn review."
            : `${currentPlayer?.name ?? "The next player"} is next. Turn actions will be enabled in the turn-action phase.`}
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Turn actions
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              One action records one observed turn.
            </p>
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            Coming next
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Button disabled className="h-11">
            Play move
          </Button>
          <Button disabled variant="outline" className="h-11">
            Pass
          </Button>
          <Button disabled variant="outline" className="h-11">
            Exchange
          </Button>
          <Button disabled variant="outline" className="h-11">
            Resign
          </Button>
        </div>
      </section>
      {game.turns.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Saved turns
          </p>
          <div className="mt-3 space-y-2">
            {game.turns.map((turn) => (
              <div
                key={turn.id}
                className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm"
              >
                <span className="w-8 text-xs text-muted-foreground">
                  #{turn.turnNumber}
                </span>
                <strong className="flex-1">{turn.playerName}</strong>
                <span className="text-xs text-muted-foreground">
                  {turn.words.join(", ") || "Observed move"}
                </span>
                <span className="font-bold text-primary">{turn.score}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

type GamePlacementPreview = ActiveSuggestionPlacement & {
  placements: Move[] | null;
  index: number;
  failed?: boolean;
};

function GameForesightSurface({ compact, open, onOpenChange, children }: {
  compact: boolean;
  open: boolean;
  onOpenChange: (value: boolean) => void;
  children: React.ReactNode;
}) {
  if (!compact) return <div className="mt-4">{children}</div>;
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent standard className="gap-3 overflow-hidden px-4">
        <DrawerHeader className="shrink-0 px-0 pb-0 text-left">
          <DrawerTitle>Foresight results</DrawerTitle>
          <DrawerDescription className="sr-only">Check your next play or a possible reply.</DrawerDescription>
        </DrawerHeader>
        <div data-vaul-no-drag="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
          {children}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function PersistedActionGameShell({
  gameId,
  readOnly,
}: {
  gameId: string;
  readOnly: boolean;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { setPageTitle } = useOutletContext<AppShellOutletContext>();
  const belowMobile = useIsMobile();
  const isTablet = useIsTablet();
  const isMobile = belowMobile || isTablet;
  const usesAnalysisOverlay = useIsMobile(1280);
  const [game, setGame] = useState<PersistedGame | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [workingRack, setWorkingRack] = useState<Tile[]>([]);
  // Keep the replenished rack visible briefly so the reviewer sees the tile transfer.
  const [rackCelebration, setRackCelebration] =
    useState<RackCelebration | null>(null);
  const [pending, setPending] = useState<Record<string, PendingGameTile>>({});
  const [selectedRackId, setSelectedRackId] = useState<string | null>(null);
  const [draggedRackId, setDraggedRackId] = useState<string | null>(null);
  const [draggedPendingKey, setDraggedPendingKey] = useState<string | null>(
    null,
  );
  const [wildcardKey, setWildcardKey] = useState<string | null>(null);
  const [observedRackEmpty, setObservedRackEmpty] = useState(false);
  const [exchangeSelection, setExchangeSelection] = useState<string[]>([]);
  const [exchangeOpen, setExchangeOpen] = useState(false);
  const [passWarningOpen, setPassWarningOpen] = useState(false);
  const [resignOpen, setResignOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [bagPickerMode, setBagPickerMode] = useState<RackEntryMode | null>(
    null,
  );
  const [typedRack, setTypedRack] = useState<{
    mode: RackEntryMode;
    turnKey: string;
    value: string;
    open: boolean;
  } | null>(null);
  const [bagSelection, setBagSelection] = useState<string[]>([]);
  const [tileBagOpen, setTileBagOpen] = useState(false);
  const [bagStateLoading, setBagStateLoading] = useState(false);
  const [bagCountDialogOpen, setBagCountDialogOpen] = useState(false);
  const [physicalBagInput, setPhysicalBagInput] = useState("");
  const [bagEmptyConfirmationOpen, setBagEmptyConfirmationOpen] =
    useState(false);
  const [tileBagSnapPoint, setTileBagSnapPoint] = useState<
    number | string | null
  >(null);
  const [highlightPickFromBag, setHighlightPickFromBag] = useState(false);
  const [tilePickerOpen, setTilePickerOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [analyzedMove, setAnalyzedMove] = useState<Move | null>(null);
  const [placementPreview, setPlacementPreview] =
    useState<GamePlacementPreview | null>(null);
  const [analysisHasResults, setAnalysisHasResults] = useState(false);
  const [analysisQueryRackSignature, setAnalysisQueryRackSignature] =
    useState("");
  const [foresightOpen, setForesightOpen] = useState(false);
  const [foresightMode, setForesightMode] = useState<"offensive" | "defensive">(
    "offensive",
  );
  const [turnHistoryOpen, setTurnHistoryOpen] = useState(false);
  const [replenishmentAction, setReplenishmentAction] = useState<{
    input: PersistedAction;
    successMessage: string;
    replacementCount: number;
    direct?: boolean;
  } | null>(null);
  const [opponentPlayConfirmation, setOpponentPlayConfirmation] = useState<{
    input: PersistedAction;
    successMessage: string;
    playerName: string;
    score: number;
    words: string[];
    unusedTiles: Tile[];
  } | null>(null);
  const [dictionaryWarning, setDictionaryWarning] = useState<{
    input: PersistedAction;
    successMessage: string;
    words: string[];
    isOpponentPlay: boolean;
  } | null>(null);
  const [keyboardHotkeysEnabled, setKeyboardHotkeysEnabled] = useState(true);
  const [keyboardBoardArmed, setKeyboardBoardArmed] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [replayPosition, setReplayPosition] = useState(0);
  const [practiceTurnId, setPracticeTurnId] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const {
    preview: tileSelectionPreview,
    select: showSelectionPreview,
    clear: clearSelectionPreview,
    clearIf: clearSelectionPreviewIf,
  } = useTileSelectionPreview();

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void loadPersistedGame(gameId)
      .then((nextGame) => {
        if (active) {
          setGame(nextGame);
          setReplayPosition(
            nextGame.status === "ongoing"
              ? nextGame.turns.length
              : Math.max(0, nextGame.turns.length - 1),
          );
        }
      })
      .catch((requestError) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load this game.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [gameId]);

  const orderedTurns = useMemo(
    () => [...(game?.turns ?? [])].sort((a, b) => a.turnNumber - b.turnNumber),
    [game?.turns],
  );
  const replayMode = game?.status === "completed" ? "completed" : "ongoing";
  const navigation = useTurnNavigation({
    itemCount: orderedTurns.length,
    position: replayPosition,
    mode: replayMode,
    canNavigate: !placementPreview,
    onPositionChange: setReplayPosition,
  });
  const currentPlayer = game?.players.find(
    (player) => player.id === game.currentPlayerId,
  );
  const knownUserRack =
    game?.players.find((player) => player.role === "user")?.rack ?? [];
  const availableBagCount = game
    ? drawableBagCount(game.bag.length, game.bagEmptyConfirmed, game.tileState?.physicalBagCount)
    : 0;
  const knownOpponentRackCount =
    currentPlayer?.role === "opponent" &&
    (workingRack.length > 0 || Object.keys(pending).length > 0)
      ? workingRack.length + Object.keys(pending).length
      : undefined;
  const tileBagPreviewCount = game?.tileState ? availableBagCount : getTileBagPreviewCount({
    candidateCount: availableBagCount,
    activeRole: currentPlayer?.role ?? null,
    opponentRackCount: knownOpponentRackCount,
  });
  const userRackSlots =
    currentPlayer?.role === "user" ? Math.max(0, 7 - knownUserRack.length) : 0;
  const userRackDrawLimit = game?.tileState
    ? Math.min(userRackSlots, game.tileState.initialUserSlots)
    : Math.min(userRackSlots, availableBagCount);
  const userNeedsRackTiles = userRackDrawLimit > 0;
  const playReplacementCount =
    currentPlayer?.role === "user"
      ? Math.min(Object.keys(pending).length, availableBagCount)
      : 0;
  const rackEntryLabel = `Add ${userRackDrawLimit} tile${userRackDrawLimit === 1 ? "" : "s"}`;
  const rackEntryHint = "Finish your rack before you play.";
  const lastTurnNumber = game?.turns[0]?.turnNumber ?? 0;
  const liveTurnKey = game
    ? `${game.id}:${game.currentPlayerId ?? "none"}:${lastTurnNumber}`
    : "";
  const activeTypedRack =
    typedRack?.open &&
    typedRack.turnKey === liveTurnKey &&
    game?.status === "ongoing" &&
    !navigation.isHistorical
      ? typedRack
      : null;
  const gameStatusMessage = game
    ? getGameStatusMessage({
        state: "ready",
        currentPlayerId: game.currentPlayerId,
        players: game.players,
        turns: game.turns,
      })
    : getGameStatusMessage({ state: "loading" });
  const turnTitle =
    game?.status === "completed"
      ? "Game history"
      : currentPlayer?.role === "user"
        ? "Your Turn"
        : currentPlayer
          ? `${currentPlayer.name}'s Turn`
          : "Game in Progress";

  const pageTitle = practiceTurnId ? "Historical practice" : turnTitle;
  useEffect(() => {
    if (!game) return;
    setPageTitle(pageTitle);
    return () => setPageTitle(null);
  }, [game, setPageTitle, pageTitle]);

  const displayedBoard =
    game && navigation.isCurrent
      ? game.board
      : (orderedTurns[navigation.position]?.boardAfter ?? {});
  const hookDetector = useHookDetector(boardToAnalysisInput(displayedBoard));
  const hookDetectorEnabled = Object.keys(displayedBoard).length > 0 && Object.keys(pending).length === 0;
  const validation = useMemo(
    () => validateMove(displayedBoard, pending),
    [displayedBoard, pending],
  );
  const selectedRackTile = workingRack.find(
    (tile) => tile.id === selectedRackId,
  );
  const selectedLetter = selectedRackTile
    ? selectedRackTile.wildcard
      ? "?"
      : selectedRackTile.letter
    : "";
  // The analyzer sees the same physical tiles as the game editor. Pending
  // tiles are included because they have only moved from the rack to the
  // temporary board draft; they have not left the player's rack permanently.
  const analysisRack = useMemo(
    () => getAnalysisRackLetters(workingRack, pending),
    [workingRack, pending],
  );
  const foresightTileState = useMemo(
    () => (game ? createOngoingGameForesightTileState(game) : null),
    [game],
  );
  useAnalyzerWarmup(Boolean(analysisRack));
  const currentAnalysisRackSignature = rackSignature(analysisRack);
  const hasCurrentAnalysisResults =
    analysisHasResults &&
    analysisQueryRackSignature === currentAnalysisRackSignature;
  const selectedMove =
    analyzedMove &&
    game?.status === "ongoing" &&
    !navigation.isHistorical &&
    Object.keys(pending).length === analyzedMove.tiles.length &&
    analyzedMove.tiles.every((tile) => {
      const staged = pending[`${tile.row},${tile.col}`];
      return (
        staged?.letter === tile.letter &&
        Boolean(staged.wildcard) === Boolean(tile.blank)
      );
    })
      ? analyzedMove
      : null;
  const activePlacementPreview =
    hasCurrentAnalysisResults && placementPreview?.move === selectedMove ? placementPreview : null;

  const gameAnalysisBoard = useMemo(
    () => (game ? boardToAnalysisInput(game.board) : []),
    [game?.board],
  );
  const foresightBag =
    foresightTileState?.remainingTiles.map((tile) => tile.wildcard ? "?" : tile.letter) ?? [];
  const defensivePool = game?.bag.map((tile) => tile.wildcard ? "?" : tile.letter) ?? [];
  const foresightPositionKey = JSON.stringify({
    unseen: [...defensivePool].sort(),
    turn: liveTurnKey,
    board: gameAnalysisBoard,
    rack: rackSignature(analysisRack),
    bag: [...foresightBag].sort(),
  });
  const { queue: foresightQueue, snapshot: foresightQueueSnapshot } =
    useForesightModes(foresightPositionKey);

  useEffect(() => {
    if (placementPreview && !activePlacementPreview) setPlacementPreview(null);
  }, [placementPreview, activePlacementPreview]);

  const [analysisBusy, setAnalysisBusy] = useState(false);
  const [overrideKey, setOverrideKey] = useState("");
  const training = game?.status === "ongoing" && !navigation.isHistorical && !readOnly && currentPlayer;
  const source = training
    ? gameHintPosition(liveTurnKey, game.board, workingRack, pending)
    : null;
  const sourceKey = source ? analysisPositionKey(source.turn, source.request) : "";
  useEffect(() => setOverrideKey(""), [sourceKey]);
  const challenge = source && overrideKey === sourceKey
    ? { ...source, request: { ...source.request, allowInvalidBoardWords: true } }
    : source;
  const hints = useBoardHints("game:" + game?.id, challenge, 1280, setOverrideKey);

  const updateAnalysisResults = useCallback(
    (hasResults: boolean, queryRackSignature = "", acceptedKey = "") => {
      if (hasResults) setOverrideKey(acceptedKey);
      setAnalysisHasResults(hasResults);
      setAnalysisQueryRackSignature(hasResults ? queryRackSignature : "");
    },
    [],
  );

  const gameAnalysisRequest: AnalyzeRequest | null =
    game && currentPlayer && !navigation.isHistorical && foresightTileState
      ? initialAnalysis(gameAnalysisBoard, analysisRack.split(""))
      : null;
  const foresightAnalysisCacheKey = gameAnalysisRequest
    ? {
        ...gameAnalysisRequest,
        rack: [...gameAnalysisRequest.rack].sort(),
      }
    : null;
  const offensiveForesightJob: ForesightQueueJob | null = gameAnalysisRequest
    ? {
        mode: "offensive",
        positionKey: foresightPositionKey,
        requestKey: JSON.stringify({
          analysis: foresightAnalysisCacheKey,
          selected: selectedMove,
          bag: [...foresightBag].sort(),
        }),
        execute: async (signal, onProgress, scope) => {
          const position =
            getSharedAnalysis(gameAnalysisRequest) ??
            (await requestSharedAnalysis(gameAnalysisRequest));
          if (signal.aborted) throw signal.reason;
          let partial: ForesightResponse | null = null;
          try {
            return await requestForesight(
              {
                scope: scope ?? "quick",
                candidates: [
                  ...(selectedMove ? [selectedMove] : []),
                  ...position.suggestions.slice(0, 5),
                ],
                board: gameAnalysisRequest.board,
                rack: gameAnalysisRequest.rack,
                dictionary: position.dictionary,
                bag: foresightBag,
                maxDrawTiles: 7,
              },
              (progress) => {
                partial = progress;
                onProgress(progress);
              },
              { signal },
            );
          } catch (reason) {
            if (partial) {
              onProgress(foresightStreamFailureResult(partial, reason));
            }
            throw reason;
          }
        },
      }
    : null;
  const defensiveMove =
    currentPlayer?.role === "opponent"
      ? hasCurrentAnalysisResults
        ? createObservedDefensiveMove(pending, validation)
        : null
      : selectedMove;
  const defensiveEvidence =
    currentPlayer?.role === "opponent" ? "opponent" : "pending";
  const defensiveForesightJob: ForesightQueueJob | null =
    gameAnalysisRequest && defensiveMove && defensiveForesightEnabled
      ? {
          mode: "defensive",
          positionKey: foresightPositionKey,
          requestKey: JSON.stringify({
            analysis: foresightAnalysisCacheKey,
            unseen: [...defensivePool].sort(),
            move: defensiveMove,
            evidence: defensiveEvidence,
          }),
          execute: async (signal) => {
            const position =
              getSharedAnalysis(gameAnalysisRequest) ??
              (await requestSharedAnalysis(gameAnalysisRequest));
            if (signal.aborted) throw signal.reason;
            return requestDefensiveForesight(
              createDefensiveForesightRequest(
                position,
                defensiveMove,
                defensivePool,
                defensiveEvidence,
              ),
              { signal },
            );
          },
        }
      : null;
  const expanded = useExpandedForesight(offensiveForesightJob);
  const selectedForesightJob =
    foresightMode === "offensive"
      ? offensiveForesightJob
      : defensiveForesightJob;
  const runSelectedForesight = (): void => {
    setForesightOpen(true);
    if (selectedForesightJob) foresightQueue.request(selectedForesightJob);
  };

  const changeForesightMode = (mode: "offensive" | "defensive"): void => {
    setForesightMode(mode);
    const job =
      mode === "offensive" ? offensiveForesightJob : defensiveForesightJob;
    if (foresightOpen && job) foresightQueue.request(job);
  };

  useTileHotkeys({
    enabled: Boolean(
      game &&
        game.status === "ongoing" &&
        keyboardHotkeysEnabled &&
        !actionLoading &&
        !navigation.isHistorical &&
        !exchangeOpen &&
        !passWarningOpen &&
        !resignOpen &&
        !deleteOpen &&
        !activeTypedRack &&
        !dictionaryWarning &&
        !replenishmentAction &&
        !opponentPlayConfirmation &&
        !wildcardKey,
    ),
    onKey: handleGameTileHotkey,
  });

  useEffect(() => {
    if (!liveTurnKey) return;
    setWorkingRack(
      currentPlayer?.role === "user"
        ? (currentPlayer.rack ?? []).map((tile) => ({ ...tile }))
        : [],
    );
    setPending({});
    setSelectedRackId(null);
    setWildcardKey(null);
    setObservedRackEmpty(false);
    setExchangeSelection([]);
    setBagPickerMode(null);
    setBagSelection([]);
    setHighlightPickFromBag(false);
    setKeyboardBoardArmed(game?.status === "ongoing");
    setOpponentPlayConfirmation(null);
    setReplenishmentAction(null);
    setAnalysisOpen(false);
    setForesightOpen(false);
    setForesightMode("offensive");
    setAnalysisHasResults(false);
    setAnalyzedMove(null);
    setPlacementPreview(null);
    setAnalysisQueryRackSignature("");
    clearSelectionPreview();
  }, [clearSelectionPreview, currentPlayer, game?.status, liveTurnKey]);

  useEffect(() => {
    if (!rackCelebration) return;
    const timeout = window.setTimeout(() => setRackCelebration(null), 2200);
    return () => window.clearTimeout(timeout);
  }, [rackCelebration]);

  const clearPendingMove = useCallback(
    (showFeedback = true) => {
      const pendingTiles = Object.values(pending);
      if (!pendingTiles.length) return;
      setPending({});
      setWorkingRack((current) => [
        ...current,
        ...pendingTiles.map((tile) => ({
          id: tile.tileId,
          letter: tile.wildcard ? "?" : tile.letter,
          points: tile.points,
          ...(tile.wildcard ? { wildcard: true } : {}),
        })),
      ]);
      setWildcardKey(null);
      setSelectedRackId(null);
      clearSelectionPreview();
      if (showFeedback) {
        setFeedback("Pending move cleared. Choose tiles again when ready.");
      }
    },
    [clearSelectionPreview, pending],
  );

  useEffect(() => {
    if (!navigation.isHistorical) return;
    clearPendingMove(false);
    setSelectedRackId(null);
    setWildcardKey(null);
    setHighlightPickFromBag(false);
    setKeyboardBoardArmed(false);
    setAnalysisOpen(false);
    clearSelectionPreview();
  }, [clearPendingMove, clearSelectionPreview, navigation.isHistorical]);

  const selectRackTile = (tile: Tile) => {
    setSelectedRackId(tile.id);
    showSelectionPreview(tile);
  };

  const replenishmentBaseRack = useMemo(() => {
    if (!replenishmentAction) return [];
    if (replenishmentAction.input.type !== "exchange") return workingRack;
    const exchangedIds = new Set(replenishmentAction.input.tileIds ?? []);
    return workingRack.filter((tile) => !exchangedIds.has(tile.id));
  }, [replenishmentAction, workingRack]);

  const selectedReplacementTiles = useMemo(
    () => game?.bag.filter((tile) => bagSelection.includes(tile.id)) ?? [],
    [bagSelection, game?.bag],
  );

  const replenishmentPreviewRack = useMemo(
    () => [...replenishmentBaseRack, ...selectedReplacementTiles],
    [replenishmentBaseRack, selectedReplacementTiles],
  );

  const replacementCount = Math.min(
    replenishmentAction?.replacementCount ?? 0,
    game?.bag?.length ?? 0,
  );
  const bagSelectionLimit = replenishmentAction
    ? replacementCount
    : bagPickerMode === "user-rack"
      ? userRackDrawLimit
      : bagPickerMode === "opponent-tiles"
        ? 7
        : 0;

  const toggleBagSelection = (tileId: string) => {
    const tile = game?.bag.find((candidate) => candidate.id === tileId);
    if (!tile) return;
    if (bagSelection.includes(tileId)) {
      setBagSelection((current) => current.filter((id) => id !== tileId));
      clearSelectionPreviewIf(tileId);
      return;
    }
    if (bagSelection.length >= bagSelectionLimit) {
      setFeedback(
        `Choose at most ${bagSelectionLimit} tile${bagSelectionLimit === 1 ? "" : "s"}.`,
      );
      return;
    }
    setBagSelection((current) => [...current, tileId]);
    showSelectionPreview(tile);
  };

  const selectNextBagTile = (letter: string) => {
    if (!game || !bagPickerMode || actionLoading) return;
    const normalized = letter.toUpperCase();
    const tile = game.bag.find(
      (candidate) =>
        !bagSelection.includes(candidate.id) &&
        (candidate.wildcard ? "?" : candidate.letter.toUpperCase()) ===
          normalized,
    );
    if (!tile) {
      setFeedback(
        normalized === "?"
          ? "There is no blank tile available in the bag."
          : `There is no ${normalized} tile available in the bag.`,
      );
      return;
    }
    toggleBagSelection(tile.id);
  };

  const undoBagSelection = () => {
    const lastId = bagSelection[bagSelection.length - 1];
    if (!lastId) return;
    setBagSelection((current) => current.slice(0, -1));
    clearSelectionPreviewIf(lastId);
  };

  const selectRackLetter = (letter: string) => {
    const normalized = letter.toUpperCase();
    const tile = findRackTileForLetter(normalized, workingRack);
    if (tile) {
      selectRackTile(tile);
      return;
    }

    // A loaded analysis move removes its tiles from the working rack. If the
    // user chooses one of those letters from Quick Place, treat it like
    // selecting the pending tile to undo so the tile is restored to the rack.
    const pendingKey = findPendingTileForLetter(normalized, pending);
    if (pendingKey) {
      returnPendingTileToRack(pendingKey);
      return;
    }

    setFeedback(`There is no ${normalized} tile available in this rack.`);
  };

  const placeTile = (row: number, col: number, rackId = selectedRackId) => {
    if (
      !game ||
      game.status === "completed" ||
      navigation.isHistorical ||
      !canAct
    )
      return;
    if (
      row === 7 &&
      col === 7 &&
      userNeedsRackTiles &&
      Object.keys(pending).length === 0
    ) {
      setHighlightPickFromBag(true);
    }
    setKeyboardBoardArmed(true);
    const key = `${row},${col}`;
    if (game.board[key]) {
      setFeedback("That square is already occupied.");
      return;
    }
    const existing = pending[key];
    if (existing) {
      setPending((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
      setWorkingRack((current) => [
        ...current,
        {
          id: existing.tileId,
          letter: existing.wildcard ? "?" : existing.letter,
          points: existing.points,
          ...(existing.wildcard ? { wildcard: true } : {}),
        },
      ]);
      setSelectedRackId(null);
      clearSelectionPreview();
      return;
    }
    if (userNeedsRackTiles) return;
    if (!rackId) {
      setFeedback("Choose a tile first.");
      return;
    }
    const tile = workingRack.find((candidate) => candidate.id === rackId);
    if (!tile) return;
    setPending((current) => ({
      ...current,
      [key]: {
        tileId: tile.id,
        letter: tile.wildcard ? "?" : tile.letter,
        points: tile.points,
        pending: true,
        ...(tile.wildcard ? { wildcard: true } : {}),
      },
    }));
    setWorkingRack((current) =>
      current.filter((candidate) => candidate.id !== rackId),
    );
    setSelectedRackId(null);
    clearSelectionPreview();
    if (tile.wildcard) setWildcardKey(key);
  };

  const undoLastPendingTile = () => {
    const keys = Object.keys(pending);
    const key = keys[keys.length - 1];
    if (!key) return;
    const tile = pending[key];
    setPending((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setWorkingRack((current) => [
      ...current,
      {
        id: tile.tileId,
        letter: tile.wildcard ? "?" : tile.letter,
        points: tile.points,
        ...(tile.wildcard ? { wildcard: true } : {}),
      },
    ]);
    if (wildcardKey === key) setWildcardKey(null);
    setSelectedRackId(null);
    clearSelectionPreview();
  };

  const shuffleWorkingRack = () => {
    if (!canAct || workingRack.length < 2) return;
    setWorkingRack((current) => {
      const next = [...current];
      for (let index = next.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
      }
      return next;
    });
    setSelectedRackId(null);
    clearSelectionPreview();
    setFeedback("Rack shuffled.");
  };

  const movePendingTile = (fromKey: string, row: number, col: number) => {
    const toKey = `${row},${col}`;
    if (fromKey === toKey || displayedBoard[toKey] || pending[toKey]) return;
    const tile = pending[fromKey];
    if (!tile) return;
    setPending((current) => {
      const next = { ...current };
      delete next[fromKey];
      next[toKey] = tile;
      return next;
    });
    if (wildcardKey === fromKey) setWildcardKey(toKey);
    setDraggedPendingKey(null);
    setFeedback("Tile moved. The move was validated again.");
  };

  const returnPendingTileToRack = (
    fromKey: string,
    rackIndex = workingRack.length,
  ) => {
    const tile = pending[fromKey];
    if (!tile) return;
    const rackTile: Tile = {
      id: tile.tileId,
      letter: tile.wildcard ? "?" : tile.letter,
      points: tile.points,
      ...(tile.wildcard ? { wildcard: true } : {}),
    };
    const insertionIndex = Math.max(0, Math.min(rackIndex, workingRack.length));
    setPending((current) => {
      const next = { ...current };
      delete next[fromKey];
      return next;
    });
    setWorkingRack((current) =>
      [
        ...current.slice(0, insertionIndex),
        rackTile,
        ...current.slice(insertionIndex),
      ].slice(0, 7),
    );
    if (wildcardKey === fromKey) setWildcardKey(null);
    setDraggedPendingKey(null);
    setSelectedRackId(null);
    clearSelectionPreview();
  };

  const loadAnalysisMove = (move: Move | null) => {
    if (
      !move ||
      !game ||
      game.status === "completed" ||
      navigation.isHistorical ||
      readOnly ||
      userNeedsRackTiles
    )
      return false;
    const availableRack = [
      ...workingRack,
      ...Object.values(pending).map((tile) => ({
        id: tile.tileId,
        letter: tile.wildcard ? "?" : tile.letter,
        points: tile.points,
        ...(tile.wildcard ? { wildcard: true } : {}),
      })),
    ];
    const nextPending: Record<string, PendingGameTile> = {};
    for (const tile of move.tiles) {
      const rackIndex = availableRack.findIndex((candidate) =>
        tile.blank
          ? candidate.wildcard
          : !candidate.wildcard && candidate.letter === tile.letter,
      );
      if (rackIndex < 0) {
        setFeedback(
          "The selected analysis move uses tiles not available in the current rack.",
        );
        return false;
      }
      const rackTile = availableRack.splice(rackIndex, 1)[0];
      nextPending[`${tile.row},${tile.col}`] = {
        tileId: rackTile.id,
        letter: tile.letter,
        points: tile.blank ? 0 : (tilePoints[tile.letter] ?? 0),
        pending: true,
        ...(tile.blank ? { wildcard: true } : {}),
      };
    }
    setAnalyzedMove(move);
    setPending(nextPending);
    setWorkingRack(availableRack);
    setSelectedRackId(null);
    setWildcardKey(null);
    clearSelectionPreview();
    setFeedback(
      `${move.word} loaded onto the board. You can drag or adjust the tiles.`,
    );
    return true;
  };

  const applyAnalysisRecommendation = (move: Move | null) => {
    setPlacementPreview(null);
    loadAnalysisMove(move);
  };

  const selectAnalysisPlacement = (
    selection: ActiveSuggestionPlacement,
    loadPlacements?: () => Promise<Move[]>,
  ): boolean => {
    if (!loadAnalysisMove(selection.move)) return false;

    const preview = loadPlacements
      ? { ...selection, placements: null, index: 0 }
      : null;
    setPlacementPreview(preview);
    setAnalysisOpen(false);

    if (preview && loadPlacements) {
      void loadPlacements().then(
        (placements) => {
          setPlacementPreview((current) => {
            if (current !== preview) return current;
            const selectedKey = moveKey(preview.move);
            const index = placements.findIndex(
              (move) => moveKey(move) === selectedKey,
            );
            return placements.length > 1 && index >= 0
              ? { ...preview, placements, index }
              : null;
          });
        },
        () => {
          setPlacementPreview((current) =>
            current === preview ? { ...preview, failed: true } : current,
          );
        },
      );
    }
    return true;
  };

  const previewForesightMove = (move: Move) => {
    if (!canAct || userNeedsRackTiles) return;
    const selected = selectAnalysisPlacement({
      groupKey: `foresight:${move.word}`,
      move,
    });
    if (selected) setForesightOpen(false);
  };

  const cyclePlacement = (step: -1 | 1) => {
    const placements = activePlacementPreview?.placements;
    if (!activePlacementPreview || !placements) return;

    const index =
      (activePlacementPreview.index + step + placements.length) %
      placements.length;
    const next = placements[index];
    if (loadAnalysisMove(next))
      setPlacementPreview({ ...activePlacementPreview, move: next, index });
  };

  const canDropOnBoard = (
    source: GameDragSource,
    row: number,
    col: number,
  ): boolean => {
    if (userNeedsRackTiles) return false;
    const key = `${row},${col}`;
    if (source.kind === "pending")
      return source.key === key || (!displayedBoard[key] && !pending[key]);
    return !displayedBoard[key] && !pending[key];
  };

  const canDropOnRack = (source: GameDragSource): boolean =>
    source.kind === "rack" || workingRack.length < 7;

  const pointerDrag = usePointerDragDrop<GameDragSource>({
    onDrop: (source, row, col) => {
      if (source.kind === "pending") movePendingTile(source.key, row, col);
      else placeTile(row, col, source.id);
      setDraggedRackId(null);
      setDraggedPendingKey(null);
    },
    onRackDrop: (source, index) => {
      if (source.kind === "pending") {
        returnPendingTileToRack(source.key, index);
        return;
      }
      const fromIndex = workingRack.findIndex(
        (candidate) => candidate.id === source.id,
      );
      if (fromIndex < 0 || fromIndex === index) return;
      setWorkingRack((current) => {
        const next = [...current];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(index > fromIndex ? index - 1 : index, 0, moved);
        return next;
      });
    },
    canDropOnBoard,
    canDropOnRack,
    onInvalidDrop: () =>
      setFeedback("Drop the tile on a highlighted board square or rack slot."),
  });

  const chooseWildcardLetter = (letter: string) => {
    if (!wildcardKey) return;
    setPending((current) =>
      current[wildcardKey]
        ? { ...current, [wildcardKey]: { ...current[wildcardKey], letter } }
        : current,
    );
    setWildcardKey(null);
  };

  const openBagPicker = (mode: RackEntryMode) => {
    if (!game || !currentPlayer) return;
    if (mode === "opponent-tiles") clearPendingMove(false);
    setBagSelection([]);
    setFeedback("");
    clearSelectionPreview();
    if (mode === "user-rack") setHighlightPickFromBag(false);
    setBagPickerMode(mode);
  };

  const openTileBag = () => {
    setTileBagSnapPoint(null);
    setTileBagOpen(true);
  };

  const updatePhysicalBagState = async (bagEmptyConfirmed: boolean, physicalBagCount?: number) => {
    if (!game || !currentPlayer || bagStateLoading || actionLoading) return;
    setBagStateLoading(true);
    setFeedback("");
    try {
      const nextGame = await setPersistedGameBagState(gameId, {
        playerId: currentPlayer.id,
        bagEmptyConfirmed,
        ...(physicalBagCount === undefined ? {} : { physicalBagCount }),
        expectedLastTurnNumber: lastTurnNumber,
      });
      setGame(nextGame);
      setBagEmptyConfirmationOpen(false);
      setBagCountDialogOpen(false);
      setFeedback(
        bagEmptyConfirmed
          ? "Physical bag marked empty. You may continue with a short rack."
          : "Physical bag reopened for drawing.",
      );
    } catch (requestError) {
      setFeedback(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update the physical bag state.",
      );
    } finally {
      setBagStateLoading(false);
    }
  };

  const openPhysicalBagCount = () => {
    setPhysicalBagInput(game?.tileState ? String(game.tileState.physicalBagCount) : "");
    setBagCountDialogOpen(true);
  };

  const requestPhysicalBagStateToggle = () => {
    if (!game || bagStateLoading || actionLoading) return;
    if (game.bagEmptyConfirmed) {
      if (game.tileState) { openPhysicalBagCount(); return; }
      void updatePhysicalBagState(false);
    } else {
      setBagEmptyConfirmationOpen(true);
    }
  };

  const openTypedRack = (mode: RackEntryMode) => {
    setFeedback("");
    setHighlightPickFromBag(false);
    setTypedRack((draft) =>
      draft?.turnKey === liveTurnKey && draft.mode === mode
        ? { ...draft, open: true }
        : { mode, turnKey: liveTurnKey, value: "", open: true },
    );
  };

  const closeTypedRack = () =>
    setTypedRack((draft) => (draft ? { ...draft, open: false } : null));

  const cancelDirectReplenishment = () => {
    closeTypedRack();
    setBagPickerMode(null);
    setBagSelection([]);
    setReplenishmentAction(null);
    clearSelectionPreview();
    setFeedback("");
  };

  const closeReplacementBagPicker = () => {
    if (actionLoading) return;
    if (replenishmentAction?.direct) cancelDirectReplenishment();
    else setBagPickerMode(null);
  };

  const refreshTileInventory = async () => {
    if (!game) return;
    try {
      const latest = await loadPersistedGame(gameId);
      const sameTurn =
        latest.status === game.status &&
        latest.currentPlayerId === game.currentPlayerId &&
        (latest.turns[0]?.turnNumber ?? 0) === lastTurnNumber;
      const latestRack = latest.players.find(
        (player) => player.id === latest.currentPlayerId,
      )?.rack;
      if (
        !sameTurn ||
        latestRack?.map((tile) => tile.id).join() !==
          currentPlayer?.rack?.map((tile) => tile.id).join()
      ) {
        setGame(latest);
        setReplayPosition(
          latest.status === "ongoing"
            ? latest.turns.length
            : Math.max(0, latest.turns.length - 1),
        );
        return;
      }

      // Keep the pending board and typed draft when only inventory changed.
      setGame({
        ...game,
        bag: latest.bag,
        bagCount: latest.bagCount,
        bagEmptyConfirmed: latest.bagEmptyConfirmed,
        tileState: latest.tileState,
      });
      const available = new Set(latest.bag.map((tile) => tile.id));
      setBagSelection((ids) => ids.filter((id) => available.has(id)));
      if (currentPlayer?.role === "opponent") {
        const staleMove = Object.values(pending).some(
          (tile) => !available.has(tile.tileId),
        );
        if (staleMove) clearPendingMove(false);
        setWorkingRack((rack) => rack.filter((tile) => available.has(tile.id)));
        if (staleMove && typedRack?.turnKey === liveTurnKey) {
          setTypedRack({ ...typedRack, open: true });
        }
      }
    } catch {
      // Preserve the draft and show the original save error if refresh fails.
    }
  };

  const retryReplenishmentSelection = () => {
    setBagSelection([]);
    clearSelectionPreview();
    setFeedback("Pick the replacement tiles again.");
  };

  const confirmReplenishmentSelection = async (
    replacementTileIds: string[],
  ) => {
    if (!replenishmentAction || replacementTileIds.length !== replacementCount)
      return;
    const action = replenishmentAction;
    await runAction(
      { ...action.input, replacementTileIds },
      action.successMessage,
      { rackCelebrationTileIds: replacementTileIds },
    );
  };

  const confirmBagSelection = async (
    mode: RackEntryMode,
    tileIds: string[],
  ) => {
    if (!game || !currentPlayer || actionLoading) return;
    if (mode === "replacement") {
      await confirmReplenishmentSelection(tileIds);
      return;
    }
    const selected = tileIds
      .map((id) => game.bag.find((tile) => tile.id === id))
      .filter((tile): tile is Tile => Boolean(tile));
    if (!selected.length || selected.length !== tileIds.length) return;

    setActionLoading(true);
    setFeedback("");
    try {
      if (mode === "user-rack") {
        const nextGame = await setPersistedGameRack(
          gameId,
          currentPlayer.id,
          tileIds,
          lastTurnNumber,
        );
        setGame(nextGame);
        setTypedRack(null);
        setFeedback(
          "Your rack is ready. Place the observed move on the board.",
        );
      } else {
        clearPendingMove(false);
        setWorkingRack(selected);
        setSelectedRackId(null);
        setObservedRackEmpty(false);
        setFeedback(
          "Observed rack replaced. Place the opponent’s move on the board.",
        );
        closeTypedRack();
      }
      setBagPickerMode(null);
      setBagSelection([]);
      clearSelectionPreview();
    } catch (requestError) {
      setFeedback(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save the selected tiles.",
      );
      const status = (requestError as { status?: number })?.status;
      if (status === 409 || status === 422) await refreshTileInventory();
    } finally {
      setActionLoading(false);
    }
  };

  const runAction = async (
    input: Parameters<typeof submitGameAction>[1],
    successMessage: string,
    options: { rackCelebrationTileIds?: string[] } = {},
  ) => {
    if (readOnly) return;
    setActionLoading(true);
    setFeedback("");
    try {
      const nextGame = await submitGameAction(gameId, {
        ...input,
        expectedLastTurnNumber: lastTurnNumber,
      });
      setTypedRack(null);
      if (options.rackCelebrationTileIds?.length) {
        const userRack = nextGame.players.find(
          (player) => player.role === "user",
        )?.rack;
        setRackCelebration({
          tiles: (userRack ?? []).map((tile) => ({ ...tile })),
          addedTileIds: options.rackCelebrationTileIds,
        });
      }
      setGame(nextGame);
      setReplayPosition(
        nextGame.status === "ongoing"
          ? nextGame.turns.length
          : Math.max(0, nextGame.turns.length - 1),
      );
      setFeedback(successMessage);
      setPassWarningOpen(false);
      setResignOpen(false);
      setExchangeOpen(false);
      setReplenishmentAction(null);
    } catch (requestError) {
      const actionError = requestError as Error & {
        code?: string;
        invalidWords?: string[];
        replacementCount?: number;
        status?: number;
      };
      if (actionError.code === "pass_deadlock_warning")
        setPassWarningOpen(true);
      else if (actionError.code === "dictionary_warning") {
        setDictionaryWarning({
          input,
          successMessage,
          words: actionError.invalidWords ?? [],
          isOpponentPlay: input.type === "play" && input.manualRack !== true,
        });
        setExchangeOpen(false);
      } else if (actionError.code === "replenishment_required") {
        const direct =
          replenishmentAction?.direct ||
          (usesAnalysisOverlay &&
            input.type === "play" &&
            input.manualRack === true);
        const requiredCount = actionError.replacementCount ?? 0;
        setReplenishmentAction({
          input,
          successMessage,
          replacementCount: requiredCount,
          direct,
        });
        if (replenishmentAction?.direct) {
          setBagSelection((ids) => ids.slice(0, requiredCount));
        } else {
          setBagSelection([]);
          setBagPickerMode(null);
          if (direct) openTypedRack("replacement");
        }
        setExchangeOpen(false);
        if (direct) await refreshTileInventory();
        setFeedback(
          actionError.message ||
            "Choose replacement tiles before ending this turn.",
        );
      } else {
        setFeedback(actionError.message || "Unable to save this action.");
        if (
          actionError.status === 409 ||
          actionError.code === "tile_inventory_changed"
        ) {
          await refreshTileInventory();
        }
      }
    } finally {
      setActionLoading(false);
    }
  };

  const submitPlay = () => {
    if (actionLoading || replenishmentAction || !canAct) return;
    if (
      !game ||
      !currentPlayer ||
      navigation.isHistorical ||
      wildcardKey ||
      opponentPlayConfirmation
    )
      return setFeedback("Choose a letter for every blank tile first.");
    if (userNeedsRackTiles) return setFeedback(rackEntryHint);
    if (validation.status !== "valid") return setFeedback(validation.reason);
    const placements = Object.entries(pending).map(([key, tile]) => {
      const [row, col] = key.split(",").map(Number);
      return {
        row,
        col,
        tileId: tile.tileId,
        letter: tile.letter,
        ...(tile.wildcard ? { wildcard: true } : {}),
      };
    });
    const input: PersistedAction = {
      type: "play",
      playerId: currentPlayer.id,
      placements,
      observedRackEmpty: currentPlayer.role === "opponent" && observedRackEmpty,
      manualRack: currentPlayer.role === "user",
    };
    const successMessage = `Saved ${validation.score} points for ${currentPlayer.name}.`;
    if (currentPlayer.role === "opponent") {
      const selectedObservedTiles: Tile[] = [
        ...workingRack,
        ...Object.values(pending).map((tile) => ({
          id: tile.tileId,
          letter: tile.wildcard ? "?" : tile.letter,
          points: tile.points,
          ...(tile.wildcard ? { wildcard: true } : {}),
        })),
      ];
      setOpponentPlayConfirmation({
        input,
        successMessage,
        playerName: currentPlayer.name,
        score: validation.score,
        words: validation.words,
        unusedTiles: getUnusedRackTiles(
          selectedObservedTiles,
          placements.map((placement) => placement.tileId),
        ),
      });
      return;
    }
    if (usesAnalysisOverlay && playReplacementCount > 0) {
      setReplenishmentAction({
        input,
        successMessage,
        replacementCount: playReplacementCount,
        direct: true,
      });
      openTypedRack("replacement");
      return;
    }
    void runAction(input, successMessage);
  };

  function handleGameTileHotkey(key: TileHotkey): void {
    if (bagPickerMode) {
      if (key === "Backspace") undoBagSelection();
      else if (key !== "Enter") selectNextBagTile(key);
      return;
    }

    if (userNeedsRackTiles) return;
    if (key === "Enter") {
      if (!actionLoading) submitPlay();
      return;
    }
    if (key === "Backspace") {
      if (Object.keys(pending).length) undoLastPendingTile();
      else {
        setSelectedRackId(null);
        clearSelectionPreview();
      }
      return;
    }
    selectRackLetter(key);
  }

  const submitPass = (confirmEnd = false) => {
    if (
      !canAct ||
      !currentPlayer ||
      navigation.isHistorical ||
      Object.keys(pending).length
    )
      return setFeedback("Clear the pending tiles before passing.");
    void runAction(
      { type: "pass", playerId: currentPlayer.id, confirmEnd },
      "Pass saved. The next player is ready.",
    );
  };

  const submitExchange = () => {
    if (
      !canAct ||
      !currentPlayer ||
      navigation.isHistorical ||
      Object.keys(pending).length ||
      !exchangeSelection.length
    )
      return;
    const selected = workingRack.filter((tile) =>
      exchangeSelection.includes(tile.id),
    );
    void runAction(
      {
        type: "exchange",
        playerId: currentPlayer.id,
        manualRack: currentPlayer.role === "user",
        ...(currentPlayer.role === "user"
          ? { tileIds: exchangeSelection }
          : { letters: selected.map((tile) => tile.letter) }),
      },
      "Exchange saved. The next player is ready.",
    );
  };

  const resign = () => {
    if (!canAct || !currentPlayer || navigation.isHistorical) return;
    void runAction(
      { type: "resign", playerId: currentPlayer.id },
      "The game was marked as resigned.",
    );
  };

  const confirmDelete = async () => {
    if (readOnly) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await deletePersistedGame(gameId);
      navigate(
        location.pathname.startsWith("/history/") ? "/history" : "/games",
        { replace: true },
      );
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

  if (loading)
    return (
      <div className="grid min-h-[50vh] place-items-center p-6 text-sm text-muted-foreground">
        Loading saved game…
      </div>
    );
  if (error || !game)
    return (
      <div className="space-y-4 p-4 sm:p-0">
        <Link to="/games" className="text-sm font-semibold text-primary">
          ← Back to games
        </Link>
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          {error ?? "Game not found."}
        </div>
      </div>
    );

  const directReplenishment = replenishmentAction?.direct === true;
  const replenishmentPickerContent = (
    <div className="space-y-4">
      <div className={directReplenishment ? "" : "grid gap-3 sm:grid-cols-2"}>
        {!directReplenishment && (
          <section className="rounded-xl border border-border bg-muted/30 p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Current rack
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              After the tiles played this turn
            </p>
            <RackTileRow
              tiles={replenishmentBaseRack}
              readOnly
              ariaLabel="Current rack before replenishment"
              className="mt-3"
            />
          </section>
        )}
        <section className="rounded-xl border border-primary/30 bg-primary/5 p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Rack preview
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Highlighted tiles will be added when saved
          </p>
          <RackTileRow
            tiles={replenishmentPreviewRack}
            readOnly
            ariaLabel="Rack after replenishment preview"
            variant={directReplenishment ? "compact" : "default"}
            className="mt-3"
            getTileClassName={(tile) =>
              bagSelection.includes(tile.id ?? "")
                ? "border-primary bg-primary/10 text-primary ring-2 ring-primary/30"
                : undefined
            }
          />
        </section>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Pick replacement tiles</p>
            <p className="text-xs text-muted-foreground">
              Choose {replacementCount} tile
              {replacementCount === 1 ? "" : "s"}.
            </p>
          </div>
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground">
            {bagSelection.length}/{replacementCount}
          </span>
        </div>
        <BagTilePicker
          bag={game.bag}
          board={game.board}
          rack={knownUserRack}
          selectedIds={bagSelection}
          selectionLimit={bagSelectionLimit}
          disabled={actionLoading}
          onToggle={toggleBagSelection}
        />
      </div>
      {feedback && (
        <p role="status" className="text-sm font-medium text-foreground">
          {feedback}
        </p>
      )}
      <div
        className={`flex flex-col-reverse gap-2 border-t border-border pt-3 sm:flex-row sm:justify-end ${directReplenishment ? "sticky bottom-0 bg-background pb-2" : ""}`}
      >
        <Button
          type="button"
          variant="outline"
          onClick={
            directReplenishment
              ? cancelDirectReplenishment
              : retryReplenishmentSelection
          }
          disabled={actionLoading}
          className="min-h-11"
        >
          {directReplenishment ? "Back to board" : "Retry picking"}
        </Button>
        <Button
          type="button"
          onClick={() => void confirmReplenishmentSelection(bagSelection)}
          disabled={
            actionLoading ||
            !replenishmentAction ||
            bagSelection.length !== replacementCount
          }
          className="min-h-11"
        >
          {directReplenishment ? "Save play & end turn" : "Confirm & save"}
        </Button>
      </div>
    </div>
  );

  const user = game.players.find((player) => player.role === "user");
  const opponent = game.players.find((player) => player.role === "opponent");
  const isOngoing = game.status === "ongoing";
  const isCompleted = game.status === "completed";
  const analysisTurnKey = liveTurnKey;
  const canAct =
    Boolean(currentPlayer) &&
    isOngoing &&
    !readOnly &&
    !navigation.isHistorical &&
    !actionLoading &&
    !opponentPlayConfirmation &&
    !replenishmentAction;
  const canPlay = canAct && !userNeedsRackTiles;
  const canSubmitPlay = canPlay && validation.status === "valid";
  const defensiveForesightEligible =
    defensiveForesightEnabled &&
    canAct &&
    Boolean(selectedMove);
  const observedDefensiveForesightEligible =
    defensiveForesightEnabled &&
    currentPlayer?.role === "opponent" &&
    canAct &&
    hasCurrentAnalysisResults &&
    validation.status === "valid";
  const selectedForesightState =
    foresightQueueSnapshot.modes[foresightMode];
  const selectedForesightStateMatches =
    selectedForesightState.requestKey === selectedForesightJob?.requestKey;
  const foresightStage: ForesightPanelStage = selectedForesightStateMatches
    ? selectedForesightState.status
    : "idle";
  const foresightResult =
    foresightQueueSnapshot.modes.offensive.requestKey ===
    offensiveForesightJob?.requestKey
      ? (foresightQueueSnapshot.modes.offensive.result as ForesightResponse | null)
      : null;
  const defensiveForesightResult =
    foresightQueueSnapshot.modes.defensive.requestKey ===
    defensiveForesightJob?.requestKey
      ? (foresightQueueSnapshot.modes.defensive.result as DefensiveForesightResponse | null)
      : null;
  const foresightError = selectedForesightStateMatches
    ? selectedForesightState.error
    : null;
  const playNeedsDraw =
    playReplacementCount > 0 && validation.status === "valid";
  const turnPlan = userNeedsRackTiles
    ? rackEntryHint
    : playNeedsDraw
      ? "Enter the tiles you draw to finish your turn."
      : currentPlayer?.role === "opponent"
        ? game.turns.length === 0
          ? "Opponent opens · Type the observed tiles → play through the center → submit."
          : "Opponent's turn · Enter the tiles you saw → record the move."
        : currentPlayer?.role === "user"
          ? game.turns.length === 0
            ? "Opening turn · Analyze your rack → play through the center."
            : "Your turn · Analyze the current board → submit your move."
          : "Choose a turn action to continue.";

  const opponentEntry = !isCompleted && !navigation.isHistorical && currentPlayer?.role === "opponent"
    ? {
        id: "observed-opponent-tiles",
        label: "Type tiles",
        icon: Keyboard,
        hideIcon: true,
        disabled: !canAct,
        onClick: () => openTypedRack("opponent-tiles"),
      }
    : null;
  const mobileActionGroups: MobileBoardActionGroup[] = [
    {
      id: "move",
      label: "Build your move",
      description: "Choose tiles, adjust the draft, or get a move suggestion.",
      icon: Hand,
      actions: [
        {
          id: "hook-detector",
          label: "Hook Detector",
          description: "Find straight bingo hooks on the board.",
          icon: Anchor,
          disabled: !hookDetectorEnabled,
          onSelect: () => hookDetector.setOpen(true),
        },
        {
          id: "quick-place",
          label: "Pick a tile",
          description: selectedLetter
            ? `Selected ${selectedLetter}. Return to the board to place it.`
            : "Choose a rack tile or type a letter without leaving the board.",
          icon: Hand,
          disabled: !canPlay,
          onSelect: () => setTilePickerOpen(true),
        },
        {
          id: "undo-tile",
          label: "Undo last tile",
          description: "Return the most recently placed tile to your rack.",
          icon: Undo2,
          disabled: !Object.keys(pending).length,
          onSelect: undoLastPendingTile,
        },
        {
          id: "clear-move",
          label: "Clear move",
          description: "Return every pending tile to the working rack.",
          icon: RotateCcw,
          disabled: !Object.keys(pending).length,
          onSelect: clearPendingMove,
        },
      ],
    },
    {
      id: "rack-actions",
      label: "Rack actions",
      description: "Reorder your rack or swap tiles before submitting.",
      icon: Shuffle,
      actions: [
        ...(opponentEntry ? [{ ...opponentEntry, onSelect: opponentEntry.onClick }] : []),
        {
          id: "shuffle-rack",
          label: "Shuffle",
          description: "Randomize the working rack without changing its tiles.",
          icon: Shuffle,
          disabled: !canAct || workingRack.length < 2,
          onSelect: shuffleWorkingRack,
        },
        {
          id: userNeedsRackTiles ? "pick-user-rack" : "tile-swap",
          label: userNeedsRackTiles ? "Type tiles" : "Tile swap",
          description: userNeedsRackTiles
            ? "Complete your rack before recording the move."
            : "Choose tiles to exchange from your rack.",
          icon: userNeedsRackTiles ? Keyboard : ArrowLeftRight,
          disabled:
            !canAct ||
            (!userNeedsRackTiles &&
              (Object.keys(pending).length > 0 || !workingRack.length)),
          onSelect: userNeedsRackTiles
            ? () => openTypedRack("user-rack")
            : () => {
                setExchangeSelection([]);
                setExchangeOpen(true);
              },
        },
      ],
    },
    {
      id: "turn-actions",
      label: "Turn actions",
      description: "Record the observed play, pass, exchange, or resignation.",
      icon: ListChecks,
      actions: [
        {
          id: "pass",
          label: "Pass",
          description: "Record a pass without changing the board.",
          icon: Hand,
          disabled: !canAct || Object.keys(pending).length > 0,
          onSelect: () => submitPass(),
        },
        {
          id: "resign",
          label: "Resign game",
          description: "End the saved game immediately after confirmation.",
          icon: Trash2,
          disabled: !canAct,
          destructive: true,
          onSelect: () => setResignOpen(true),
        },
      ],
    },
    {
      id: "tiles",
      label: "Tiles & bag",
      description: "Set the rack or record observed tiles from the bag.",
      icon: PackageOpen,
      actions: [
        {
          id: "pick-rack",
          label: "Pick from bag",
          description: "Complete your rack before recording your move.",
          icon: PackageOpen,
          disabled: !canAct || !userNeedsRackTiles,
          onSelect: () => openBagPicker("user-rack"),
        },
        {
          id: "physical-bag-state",
          label: game.bagEmptyConfirmed
            ? "Reopen physical bag"
            : "Mark physical bag empty",
          description: game.bagEmptyConfirmed
            ? "Allow unseen inventory to be used for future draws again."
            : "Confirm that the real tile bag has no tiles left to draw.",
          icon: PackageOpen,
          disabled: !canAct || bagStateLoading,
          onSelect: requestPhysicalBagStateToggle,
        },
        {
          id: "physical-bag-count",
          label: "Set physical bag count",
          description: "Reconcile the physical tile count with the unseen inventory.",
          icon: PackageOpen,
          disabled: !canAct || bagStateLoading,
          onSelect: openPhysicalBagCount,
        },
        {
          id: "replacement-tiles",
          label: "Type replacement tiles",
          description:
            "Finish the pending replenishment before ending the turn.",
          icon: Keyboard,
          disabled:
            !replenishmentAction || navigation.isHistorical || actionLoading,
          onSelect: () => openTypedRack("replacement"),
        },
      ],
    },
    {
      id: "review",
      label: "Review & tools",
      description:
        "Move through saved turns, inspect history, or adjust input tools.",
      icon: Settings2,
      actions: [
        {
          id: "keyboard",
          label: "Keyboard controls",
          description: keyboardHotkeysEnabled
            ? "Hotkeys are on."
            : "Hotkeys are off.",
          icon: Keyboard,
          onSelect: () => setKeyboardOpen(true),
        },
        {
          id: "turn-history",
          label: "Saved turns",
          description: `${orderedTurns.length} turn${orderedTurns.length === 1 ? "" : "s"} recorded in this game.`,
          icon: Clock3,
          disabled: !orderedTurns.length,
          onSelect: () => setTurnHistoryOpen(true),
        },
        {
          id: "previous-turn",
          label: "Previous turn",
          description: "Review the prior board snapshot.",
          icon: BookOpen,
          disabled: !navigation.canPrevious,
          onSelect: navigation.goPrevious,
        },
        {
          id: "next-turn",
          label: "Next turn",
          description: "Review the next saved board snapshot.",
          icon: BookOpen,
          disabled: !navigation.canNext,
          onSelect: navigation.goNext,
        },
        {
          id: "return-current",
          label:
            replayMode === "ongoing"
              ? "Return to current turn"
              : "Go to latest turn",
          description: "Leave review mode and return to the latest board.",
          icon: Eye,
          disabled: !navigation.isHistorical,
          onSelect:
            replayMode === "ongoing"
              ? navigation.goToCurrent
              : () => setReplayPosition(Math.max(0, orderedTurns.length - 1)),
        },
        {
          id: "delete-game",
          label: "Delete game",
          description: "Remove this saved game after confirmation.",
          icon: Trash2,
          destructive: true,
          disabled: readOnly,
          onSelect: () => {
            setDeleteError(null);
            setDeleteOpen(true);
          },
        },
      ],
    },
  ];

  const compactForesight = usesAnalysisOverlay;
  const mobileTileBagAction = currentPlayer
    ? {
        id: "tile-bag",
        label: "Tile Bag",
        icon: PackageOpen,
        iconNode: (
          <TileBagIcon
            count={tileBagPreviewCount}
            className="h-7 w-7"
          />
        ),
        title: "Tile bag",
        onClick: openTileBag,
      }
    : undefined;

  const placementControls = activePlacementPreview
    ? {
        word: activePlacementPreview.move.word,
        score: activePlacementPreview.move.score,
        position: activePlacementPreview.index + 1,
        total: activePlacementPreview.placements?.length,
        failed: activePlacementPreview.failed,
        disabled: !canAct,
        onCycle: cyclePlacement,
      }
    : undefined;
  const analysisOverlayPanel = !isCompleted && !navigation.isHistorical && (
    <GameAnalysisPanel
      board={game.board}
      futureBag={foresightBag}
      rack={analysisRack}
      turnKey={analysisTurnKey}
      autoAnalyze
      onBusyChange={setAnalysisBusy}
      overrideKey={overrideKey}
      compactResults={isMobile}
      onMoveSelected={applyAnalysisRecommendation}
      onMoveChosen={selectAnalysisPlacement}
      activePlacement={activePlacementPreview ?? undefined}
      onResultsChange={updateAnalysisResults}
    />
  );

  const practiceSource = (game.status === "ongoing" || game.status === "completed") && practiceTurnId
    ? historicalHintSource(game, practiceTurnId) : null;
  if (practiceSource) return (
    <HistoricalPractice key={practiceSource.turn.id} gameId={game.id} source={practiceSource}
      onExit={() => setPracticeTurnId(null)} />
  );
  const historicalSource = (game.status === "completed" || (game.status === "ongoing" && navigation.isHistorical))
    ? historicalHintSource(game, orderedTurns[navigation.position]?.id ?? "") : null;

  return (
    <div className="space-y-4 sm:space-y-5 xl:pb-6">
      <TileSelectionPreview preview={tileSelectionPreview} />
      <GameHeader
        label={turnTitle}
        actions={
          !readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-muted-foreground hover:text-destructive"
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
            </Button>
          )
        }
      />
      {deleteError && (
        <p role="alert" className="px-3 text-sm text-destructive sm:px-0">
          {deleteError}
        </p>
      )}
      {isCompleted && game.finalResult && user && opponent && (
        <GameResultCard
          result={game.finalResult}
          user={user}
          opponent={opponent}
        />
      )}
      {!isCompleted && (!usesAnalysisOverlay || navigation.isHistorical) && (
        <div className="grid items-center gap-2 xl:grid-cols-[minmax(0,1fr)_auto]">
          {hints.strip() ?? (
            <div className="grid gap-2 xl:grid-cols-[minmax(0,1fr)_auto]">
              <LastMoveIndicator
                status={gameStatusMessage}
                className="h-11 min-h-11"
                preview={usesAnalysisOverlay ? placementControls : undefined}
              />
              {!usesAnalysisOverlay && placementControls && (
                <LastMoveIndicator
                  status={gameStatusMessage}
                  className="h-11 min-h-11"
                  preview={placementControls}
                />
              )}
            </div>
          )}
          {training && hints.desktop(!canPlay, analysisBusy)}
        </div>
      )}
      <ScoreStrip>
        <ScoreCard
          name={user?.name ?? "You"}
          score={String(user?.score ?? 0)}
          label={currentPlayer?.role === "user" ? "Your turn" : "You"}
          active={currentPlayer?.role === "user"}
          side="start"
        />
        <ScoreCard
          name={opponent?.name ?? game.opponentName}
          score={String(opponent?.score ?? 0)}
          label={
            currentPlayer?.role === "opponent"
              ? `${opponent?.name ?? game.opponentName}'s turn`
              : "Opponent"
          }
          active={currentPlayer?.role === "opponent"}
          side="end"
        />
      </ScoreStrip>
      <section className="game-board-workspace rounded-2xl border-0 bg-transparent p-0 shadow-none sm:rounded-2xl sm:border sm:border-border sm:bg-card sm:p-4 sm:shadow-sm">
        <div className="hidden items-center justify-between gap-2 px-1 sm:flex sm:mb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isCompleted ? "Final board" : "Current board"}
            </p>
            <h1 className="hidden text-lg font-bold sm:block">
              {isCompleted ? "Review this game" : "Annotate the game"}
            </h1>
          </div>
          <span className="hidden rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground sm:inline-flex">
            {game.turns.length} turns saved
          </span>
        </div>
        {game.needsTileStateReconciliation && canAct && !navigation.isHistorical && (
          <div className="mb-3 rounded-lg border bg-muted/50 p-3 text-sm">
            The physical bag count is unknown for this saved game. Set it to enable accurate draws.
            <Button variant="outline" size="sm" className="ml-2" onClick={openPhysicalBagCount}>
              Set physical bag count
            </Button>
          </div>
        )}
        <div ref={boardRef} className="relative">
          <ScrabbleBoard
            board={displayedBoard}
            hookOpenKeys={hookDetectorEnabled ? hookDetector.selected?.openSquares.map(({ row, col }) => `${row},${col}`) : undefined}
            hookTileKeys={hookDetectorEnabled ? hookDetector.selected?.hooks.map(({ row, col }) => `${row},${col}`) : undefined}
            pending={pending}
            onCellClick={
              isCompleted || navigation.isHistorical || readOnly
                ? undefined
                : placeTile
            }
            onPendingDragStart={
              isCompleted || navigation.isHistorical || readOnly
                ? undefined
                : setDraggedPendingKey
            }
            onPendingTilePointerDown={
              isCompleted || navigation.isHistorical || readOnly
                ? undefined
                : (key, event) =>
                    pointerDrag.startPointerDrag(
                      { kind: "pending", key },
                      event,
                    )
            }
            shouldSuppressClick={
              isCompleted || navigation.isHistorical || readOnly
                ? undefined
                : pointerDrag.consumeSuppressedClick
            }
            onCellDrop={
              isCompleted || navigation.isHistorical || readOnly
                ? undefined
                : (row, col) => {
                    if (draggedPendingKey)
                      movePendingTile(draggedPendingKey, row, col);
                    else if (draggedRackId) placeTile(row, col, draggedRackId);
                    setDraggedRackId(null);
                    setDraggedPendingKey(null);
                  }
            }
            validationStatus={validation.status}
            affectedKeys={validation.affectedKeys}
            moveScore={validation.score}
            dragState={pointerDrag.dragState}
          />
        </div>
        {!isCompleted && !navigation.isHistorical && (
          <div className="mt-2 space-y-2">
            <div className="hidden xl:block">
              <KeyboardTileStatus
                enabled={keyboardHotkeysEnabled}
                armed={keyboardBoardArmed}
                selectedLetter={selectedLetter}
                onToggle={() => {
                  setKeyboardHotkeysEnabled((current) => {
                    const next = !current;
                    setKeyboardBoardArmed(next);
                    return next;
                  });
                }}
              />
            </div>
            <div className="hidden xl:block">
              <MobileTilePicker
                selectedLetter={selectedLetter}
                canUndo={Object.keys(pending).length > 0}
                onSelect={selectRackLetter}
                onClear={() => {
                  setSelectedRackId(null);
                  clearSelectionPreview();
                }}
                onUndo={undoLastPendingTile}
              />
            </div>
          </div>
        )}
        <div
          className="mt-2 hidden rounded-xl bg-muted/60 px-3 py-2 text-xs leading-5 text-muted-foreground sm:block"
          aria-live="polite"
        >
          {navigation.isHistorical
            ? `Read-only snapshot for turn ${orderedTurns[navigation.position]?.turnNumber ?? navigation.position + 1}.`
            : isCompleted
              ? "This saved game is ready for turn-by-turn review."
              : `${currentPlayer?.name ?? "The next player"} is next. Choose the observed tiles below, then save exactly one action.`}
        </div>
        {!isCompleted &&
          !navigation.isHistorical &&
          !usesAnalysisOverlay &&
          !userNeedsRackTiles && (
            <GameAnalysisPanel
              board={game.board}
              futureBag={foresightBag}
              rack={analysisRack}
              turnKey={analysisTurnKey}
              onMoveSelected={applyAnalysisRecommendation}
              onMoveChosen={selectAnalysisPlacement}
              activePlacement={activePlacementPreview ?? undefined}
              onResultsChange={updateAnalysisResults}
              onBusyChange={setAnalysisBusy}
              overrideKey={overrideKey}
            />
          )}
        {!isCompleted &&
          !navigation.isHistorical &&
          currentPlayer &&
          analysisRack.length > 0 && (
            <GameForesightSurface compact={compactForesight} open={foresightOpen} onOpenChange={setForesightOpen}>
              <ForesightModeSelector
                mode={foresightMode}
                onChange={changeForesightMode}
                defensiveEnabled={defensiveForesightEnabled}
              />
              {foresightMode === "offensive" ? (
                <ForesightPanel
                  open={foresightOpen}
                  showHeading={!compactForesight}
                  stage={foresightStage}
                  result={foresightResult}
                  expanded={expanded}
                  errorMessage={foresightError ?? undefined}
                  onRun={runSelectedForesight}
                  onToggle={() => setForesightOpen((open) => !open)}
                  onPreviewMove={previewForesightMove}
                  previewDisabled={!canAct || userNeedsRackTiles}
                />
              ) : (
                <DefensiveForesightPanel
                  open={foresightOpen}
                  showHeading={!compactForesight}
                  stage={foresightStage}
                  result={defensiveForesightResult}
                  errorMessage={foresightError ?? undefined}
                  disabled={
                    currentPlayer.role === "opponent"
                      ? !observedDefensiveForesightEligible
                      : !defensiveForesightEligible
                  }
                  blockedMessage={
                    !defensiveForesightEnabled
                      ? "Defensive Foresight is disabled for this build."
                      : !hasCurrentAnalysisResults && !selectedMove
                        ? "Run Analyze first to unlock Defensive Foresight."
                        : currentPlayer.role === "opponent"
                          ? "Enter a valid observed play to check defensive exposure."
                          : "Select an analyzed placement to check defensive exposure."
                  }
                  onRun={runSelectedForesight}
                  onToggle={() => setForesightOpen((open) => !open)}
                />
              )}
            </GameForesightSurface>
          )}
      </section>
      {hookDetectorEnabled && <HookDetectorSelection detector={hookDetector} />}
      <div className="hidden xl:block">
        <HookDetectorTrigger detector={hookDetector} disabled={!hookDetectorEnabled} />
      </div>
      <HookDetectorSurface detector={hookDetector} compact={usesAnalysisOverlay} />
      {rackCelebration && (
        <section
          className="rounded-2xl border border-primary/30 bg-primary/5 p-3 shadow-sm sm:p-4"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Your rack was replenished
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                The highlighted tiles were added before the next turn.
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
              {rackCelebration.addedTileIds.length} tile
              {rackCelebration.addedTileIds.length === 1 ? "" : "s"} added
            </span>
          </div>
          <RackTileRow
            tiles={rackCelebration.tiles}
            readOnly
            showEmptySlots={false}
            ariaLabel="Replenished rack tiles"
            className="mt-3"
            getTileClassName={(tile) =>
              rackCelebration.addedTileIds.includes(tile.id ?? "")
                ? "animate-pulse border-primary bg-primary/10 text-primary ring-2 ring-primary/30"
                : undefined
            }
            getTileStyle={(tile, index) =>
              rackCelebration.addedTileIds.includes(tile.id ?? "")
                ? { animationDelay: `${index * 100}ms` }
                : undefined
            }
          />
        </section>
      )}
      <ReplayStateBanner
        isHistorical={navigation.isHistorical}
        onReturn={
          replayMode === "ongoing"
            ? navigation.goToCurrent
            : () => setReplayPosition(Math.max(0, orderedTurns.length - 1))
        }
        returnLabel={
          replayMode === "ongoing"
            ? "Return to current turn"
            : "Go to latest turn"
        }
      />
      {historicalSource && (
        <Button variant="outline" data-action-id="practice-history"
          onClick={() => setPracticeTurnId(historicalSource.turn.id)}>
          Practice this turn
        </Button>
      )}
      {orderedTurns.length > 0 && (
        <div
          className={
            isCompleted
              ? "rounded-2xl border border-border bg-card p-3 shadow-sm"
              : "hidden rounded-2xl border border-border bg-card p-3 shadow-sm sm:block"
          }
        >
          <TurnPager
            position={navigation.position}
            total={navigation.totalPositions}
            canPrevious={navigation.canPrevious}
            canNext={navigation.canNext}
            onPrevious={navigation.goPrevious}
            onNext={navigation.goNext}
            currentLabel={
              navigation.isCurrent
                ? "Current turn"
                : `Turn ${orderedTurns[navigation.position]?.turnNumber ?? navigation.position + 1}`
            }
          />
        </div>
      )}
      {!isCompleted &&
        !navigation.isHistorical &&
        currentPlayer?.role === "opponent" && (
          <section className="hidden rounded-2xl border border-border bg-card p-3 shadow-sm xl:block sm:p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Observed opponent rack
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Use this as a temporary input aid. It is not saved as the
              opponent’s hidden rack.
            </p>
            <Button
              variant="outline"
              className="mt-3 h-11 w-full"
              onClick={() => openBagPicker("opponent-tiles")}
              disabled={actionLoading}
            >
              Pick observed tiles from the bag
            </Button>
            {game.tileState ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Tracked opponent rack · {game.tileState.opponentRackCount} tiles
              </p>
            ) : <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <input
                type="checkbox"
                checked={observedRackEmpty}
                onChange={(event) => setObservedRackEmpty(event.target.checked)}
              />{" "}
              The observed rack is empty after this play
            </label>}
          </section>
        )}
      {!isCompleted && !navigation.isHistorical && (
        <section className="border-0 bg-transparent p-0 shadow-none sm:rounded-2xl sm:border sm:border-border sm:bg-card sm:p-4 sm:shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="hidden sm:block">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {currentPlayer?.role === "opponent"
                  ? "Observed tiles"
                  : "Your rack"}
              </p>
              <p className="text-sm text-muted-foreground">
                {workingRack.length} tiles available · {tileBagPreviewCount}
                {game.tileState ? " physical bag tiles" : " unseen inventory"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {userNeedsRackTiles && (
                <Button
                  variant="default"
                  size="sm"
                  className={`hidden shadow-sm xl:inline-flex ${highlightPickFromBag ? "ring-2 ring-primary/40" : ""}`}
                  onClick={() => openBagPicker("user-rack")}
                  disabled={!canAct}
                >
                  {highlightPickFromBag ? "Pick your tiles" : "Pick from bag"}
                </Button>
              )}
              <span className="hidden text-xs font-semibold text-primary sm:inline">
                {userNeedsRackTiles
                  ? rackEntryHint
                  : validation.status === "valid"
                    ? `${validation.score} pts`
                    : "Tap a tile, then tap the board"}
              </span>
            </div>
          </div>
          <RackTileRow
            tiles={workingRack}
            readOnly={readOnly || userNeedsRackTiles}
            selectedIndex={workingRack.findIndex(
              (tile) => tile.id === selectedRackId,
            )}
            draggedIndex={workingRack.findIndex(
              (tile) => tile.id === draggedRackId,
            )}
            dragTarget={pointerDrag.dragState?.target}
            ariaLabel="Current rack tiles"
            onPointerDown={(index, event) => {
              const tile = workingRack[index];
              if (tile) {
                clearSelectionPreview();
                pointerDrag.startPointerDrag(
                  { kind: "rack", id: tile.id },
                  event,
                );
              }
            }}
            onDragStart={(index) => {
              const tile = workingRack[index];
              if (tile) setDraggedRackId(tile.id);
            }}
            onDragEnd={() => setDraggedRackId(null)}
            onSelectIndex={(index) => {
              if (pointerDrag.consumeSuppressedClick()) return;
              const tile = workingRack[index];
              if (tile) selectRackTile(tile);
            }}
            onDropIndex={(index) => {
              if (draggedPendingKey) {
                returnPendingTileToRack(draggedPendingKey, index);
                return;
              }
              if (!draggedRackId) return;
              const fromIndex = workingRack.findIndex(
                (tile) => tile.id === draggedRackId,
              );
              if (fromIndex < 0 || fromIndex === index) return;
              setWorkingRack((current) => {
                const next = [...current];
                const [moved] = next.splice(fromIndex, 1);
                next.splice(index > fromIndex ? index - 1 : index, 0, moved);
                return next;
              });
            }}
          />
          <div
            className="mt-3 hidden rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground sm:block"
            aria-live="polite"
          >
            {feedback || validation.reason}
          </div>
        </section>
      )}
      {replenishmentAction &&
        !directReplenishment &&
        !navigation.isHistorical && (
          <>
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-3 shadow-sm sm:p-4 lg:hidden">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                Confirm your replenishment
              </p>
              <p className="mt-1 text-sm leading-5 text-amber-900">
                Preview your rack before the opponent is enabled. Nothing is
                saved until you confirm.
              </p>
              <Button
                className="mt-3 min-h-11 w-full sm:w-auto"
                onClick={() => openTypedRack("replacement")}
                disabled={actionLoading}
              >
                Type replacement tiles
              </Button>
            </section>
            <section className="hidden rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm lg:block">
              <div className="mb-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                  Confirm your replenishment
                </p>
                <p className="mt-1 text-sm leading-5 text-amber-900">
                  Review the rack preview and confirm the selected tiles before
                  ending your turn.
                </p>
              </div>
              {replenishmentPickerContent}
            </section>
          </>
        )}
      <section className="hidden rounded-2xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur xl:block sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Turn actions
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              One action records one observed turn.
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Button
            disabled={!canSubmitPlay}
            className="h-11"
            onClick={submitPlay}
          >
            Submit play
          </Button>
          <Button
            type="button"
            disabled={!canAct || Object.keys(pending).length > 0}
            variant="outline"
            className="h-11"
            onClick={() => submitPass()}
            aria-label="Pass turn"
          >
            <Hand className="h-4 w-4" /> Pass
          </Button>
          <Button
            disabled={
              !canAct || Object.keys(pending).length > 0 || !workingRack.length
            }
            variant="outline"
            className="h-11"
            onClick={() => {
              setExchangeSelection([]);
              setExchangeOpen(true);
            }}
          >
            <ArrowLeftRight className="h-4 w-4" /> Exchange
          </Button>
          <Button
            disabled={!canAct || workingRack.length < 2}
            variant="outline"
            className="h-11"
            onClick={shuffleWorkingRack}
          >
            <Shuffle className="h-4 w-4" /> Shuffle
          </Button>
          {currentPlayer && (
            <Button
              variant="outline"
              className="h-11"
              onClick={() => setTileBagOpen(true)}
              aria-label={`Tile Bag, ${tileBagPreviewCount} tiles remaining`}
            >
              <TileBagIcon count={tileBagPreviewCount} className="h-5 w-5" />
              Tile Bag
            </Button>
          )}
          <Button
            disabled={!canAct}
            variant="outline"
            className="h-11"
            onClick={() => setResignOpen(true)}
          >
            Resign
          </Button>
        </div>
      </section>
      <MobileBoardActionBar
        mobileBreakpoint="xl"
        sticky={!isCompleted && !navigation.isHistorical}
        hint={usesAnalysisOverlay && training && hints.button(!canPlay, analysisBusy)}
        indicator={usesAnalysisOverlay && !isCompleted && !navigation.isHistorical && (
          hints.strip(Boolean(placementControls)) ?? (
            <LastMoveIndicator status={gameStatusMessage} className="h-11 min-h-11" preview={placementControls} />
          )
        )}
        menuAsDrawer={isMobile}
        mobileLayout="compact-row"
        hintBeforeSecondary
        secondary={
          !isCompleted && !navigation.isHistorical && currentPlayer
            ? {
                id: "analyze-turn",
                label: hasCurrentAnalysisResults ? "Results" : "Analyze",
                icon: hasCurrentAnalysisResults ? ArrowLeft : Sparkles,
                textOnly: true,
                tone: "analysis",
                disabled: !canPlay || !analysisRack.length,
                onClick: () => setAnalysisOpen(true),
              }
            : undefined
        }
        primary={
          opponentEntry && !analysisRack.length ? opponentEntry :
          userNeedsRackTiles && !isCompleted && !navigation.isHistorical
            ? {
                id: "pick-user-rack",
                label: rackEntryLabel,
                busy: actionLoading,
                busyLabel: "Saving…",
                disabled: !canAct,
                icon: Keyboard,
                hideIcon: true,
                onClick: () => openTypedRack("user-rack"),
              }
            : {
                id: playNeedsDraw ? "replacement-tiles" : "submit-play",
                label:
                  isCompleted || navigation.isHistorical
                    ? "Read-only board"
                    : playNeedsDraw
                      ? `Draw ${playReplacementCount}`
                      : "Submit",
                busy: actionLoading,
                busyLabel: "Saving…",
                disabled: !canSubmitPlay,
                icon: playNeedsDraw ? Keyboard : Check,
                iconOnly: false,
                hideIcon: true,
                onClick: submitPlay,
              }
        }
        trailingActions={
          !isCompleted && !navigation.isHistorical && mobileTileBagAction
            ? [
                {
                  id: "foresight",
                  label: foresightMode === "defensive" ? "Defensive Foresight" : "Foresight",
                  icon: isForesightBusy(foresightStage) ? LoaderCircle : Telescope,
                  busy: isForesightBusy(foresightStage),
                  disabled: !canPlay || !analysisRack.length,
                  onClick: runSelectedForesight,
                },
                mobileTileBagAction,
              ]
            : []
        }
        groups={mobileActionGroups}
        status={!isCompleted && !navigation.isHistorical ? turnPlan : undefined}
      />
      <Sheet
        open={
          !isMobile &&
          !isCompleted &&
          !navigation.isHistorical &&
          Boolean(currentPlayer && tileBagOpen)
        }
        onOpenChange={setTileBagOpen}
      >
        <SheetContent
          side="right"
          className="w-full overflow-y-auto sm:max-w-xl"
        >
          <SheetHeader className="pr-10 text-left">
            <SheetTitle>Tile bag</SheetTitle>
            <SheetDescription>
              {game.bag.length} unseen tile
              {game.bag.length === 1 ? "" : "s"} remain
              in the saved inventory. Full-color tiles are unseen; muted tiles
              have already been seen on the board or in your rack.
            </SheetDescription>
            <div className="space-y-2 text-left">
              <p className="text-xs leading-5 text-muted-foreground">
                {game.tileState
                  ? "Physical bag: " + availableBagCount + " tiles. Unseen inventory includes the opponent's rack."
                  : game.bagEmptyConfirmed
                    ? "Physical bag confirmed empty. Unseen tiles may belong to the opponent's hidden rack."
                    : "If the real bag is empty, confirm it here so hidden opponent tiles are not offered as draws."}
              </p>
              <Button
                type="button"
                variant={game.bagEmptyConfirmed ? "outline" : "secondary"}
                size="sm"
                disabled={bagStateLoading || actionLoading || !currentPlayer}
                onClick={requestPhysicalBagStateToggle}
              >
                {bagStateLoading
                  ? "Saving…"
                  : game.bagEmptyConfirmed
                    ? "Reopen physical bag"
                    : "Mark physical bag empty"}
              </Button>
            </div>
          </SheetHeader>
          <div className="mt-5">
            <BagTilePicker
              bag={game.bag}
              board={game.board}
              rack={knownUserRack}
              selectedIds={[]}
              selectionLimit={0}
              disabled
              onToggle={() => undefined}
            />
          </div>
        </SheetContent>
      </Sheet>
      <Drawer
        open={
          isMobile &&
          !isCompleted &&
          !navigation.isHistorical &&
          Boolean(currentPlayer && tileBagOpen)
        }
        onOpenChange={setTileBagOpen}
        snapPoints={DRAWER_SNAP_POINTS}
        activeSnapPoint={tileBagSnapPoint ?? DRAWER_EXPANDED_SNAP_POINT}
        setActiveSnapPoint={setTileBagSnapPoint}
        snapToSequentialPoint
        closeThreshold={0.25}
      >
        <DrawerContent
          className="gap-3 overflow-hidden px-4"
          onOpenAutoFocus={() => {
            // Commit the expanded snap once the portaled drawer is mounted.
            setTileBagSnapPoint(DRAWER_EXPANDED_SNAP_POINT);
          }}
        >
          <DrawerHeader className="shrink-0 px-0 pb-0 text-left">
            <DrawerTitle>Tile bag</DrawerTitle>
            <DrawerDescription>
              {game.bag.length} unseen tile
              {game.bag.length === 1 ? "" : "s"} remain
              in the saved inventory. Full-color tiles are unseen; muted tiles
              have already been seen on the board or in your rack.
            </DrawerDescription>
            <div className="space-y-2 text-left">
              <p className="text-xs leading-5 text-muted-foreground">
                {game.tileState
                  ? "Physical bag: " + availableBagCount + " tiles. Unseen inventory includes the opponent's rack."
                  : game.bagEmptyConfirmed
                    ? "Physical bag confirmed empty. Unseen tiles may belong to the opponent's hidden rack."
                    : "If the real bag is empty, confirm it here so hidden opponent tiles are not offered as draws."}
              </p>
              <Button
                type="button"
                variant={game.bagEmptyConfirmed ? "outline" : "secondary"}
                size="sm"
                disabled={bagStateLoading || actionLoading || !currentPlayer}
                onClick={requestPhysicalBagStateToggle}
              >
                {bagStateLoading
                  ? "Saving…"
                  : game.bagEmptyConfirmed
                    ? "Reopen physical bag"
                    : "Mark physical bag empty"}
              </Button>
            </div>
          </DrawerHeader>
          <div
            className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain"
            data-vaul-no-drag=""
          >
            <div className="pb-[calc(12px+env(safe-area-inset-bottom))]">
              <BagTilePicker
                bag={game.bag}
                board={game.board}
                rack={knownUserRack}
                selectedIds={[]}
                selectionLimit={0}
                disabled
                onToggle={() => undefined}
              />
            </div>
          </div>
        </DrawerContent>
      </Drawer>
      <Sheet open={tilePickerOpen} onOpenChange={setTilePickerOpen}>
        <SheetContent
          side="bottom"
          mobileCloseStyle="handle"
          className="max-h-[82dvh] overflow-y-auto rounded-t-3xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] xl:hidden"
        >
          <SheetHeader className="pr-10 text-left">
            <SheetTitle>Pick a tile</SheetTitle>
            <SheetDescription>
              Choose a letter, then return to the board and tap the square where
              it belongs.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-5">
            <MobileTilePicker
              selectedLetter={selectedLetter}
              canUndo={Object.keys(pending).length > 0}
              forceVisible
              onSelect={selectRackLetter}
              onClear={() => {
                setSelectedRackId(null);
                clearSelectionPreview();
              }}
              onUndo={undoLastPendingTile}
            />
          </div>
        </SheetContent>
      </Sheet>
      <Sheet open={keyboardOpen} onOpenChange={setKeyboardOpen}>
        <SheetContent
          side="bottom"
          mobileCloseStyle="handle"
          className="rounded-t-3xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] xl:hidden"
        >
          <SheetHeader className="pr-10 text-left">
            <SheetTitle>Keyboard controls</SheetTitle>
            <SheetDescription>
              Use letter keys to choose tiles while the board is active.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-5">
            <KeyboardTileStatus
              enabled={keyboardHotkeysEnabled}
              armed={keyboardBoardArmed}
              selectedLetter={selectedLetter}
              onToggle={() => {
                setKeyboardHotkeysEnabled((current) => {
                  const next = !current;
                  setKeyboardBoardArmed(next);
                  return next;
                });
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
      {isMobile ? (
        <Drawer
          open={analysisOpen && !userNeedsRackTiles}
          onOpenChange={setAnalysisOpen}
        >
          <DrawerContent className="gap-3 overflow-hidden px-4">
            <DrawerHeader className="shrink-0 px-0 pb-0 text-left">
              <DrawerTitle>Analyze this turn</DrawerTitle>
              <DrawerDescription className="sr-only">
                Review ranked move suggestions without leaving the board.
              </DrawerDescription>
            </DrawerHeader>
            <div
              className="min-h-0 min-w-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain pb-[calc(12px+env(safe-area-inset-bottom))]"
              data-vaul-no-drag=""
            >
              {analysisOverlayPanel}
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Sheet
          open={usesAnalysisOverlay && analysisOpen && !userNeedsRackTiles}
          onOpenChange={setAnalysisOpen}
        >
          <SheetContent
            side="bottom"
            mobileCloseStyle="handle"
            className="max-h-[92dvh] overflow-y-auto rounded-t-3xl p-6 xl:hidden"
          >
            <SheetHeader className="pr-10 text-left">
              <SheetTitle>Analyze this turn</SheetTitle>
              <SheetDescription>
                Review ranked move suggestions without leaving the board.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-5">{analysisOverlayPanel}</div>
          </SheetContent>
        </Sheet>
      )}
      <Dialog open={turnHistoryOpen} onOpenChange={setTurnHistoryOpen}>
        <DialogContent
          mobileCloseStyle="handle"
          className="w-[calc(100%-2rem)] max-w-md rounded-2xl p-4 xl:hidden"
        >
          <DialogHeader>
            <DialogTitle>Saved turns</DialogTitle>
            <DialogDescription>
              Review the actions already recorded for this game.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55dvh] space-y-2 overflow-y-auto pr-1">
            {orderedTurns.map((turn) => (
              <button
                type="button"
                key={turn.id}
                onClick={() => {
                  setReplayPosition(Math.max(0, orderedTurns.indexOf(turn)));
                  setTurnHistoryOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-xl bg-muted/60 px-3 py-3 text-left text-sm hover:bg-muted"
              >
                <span className="w-8 text-xs text-muted-foreground">
                  #{turn.turnNumber}
                </span>
                <strong className="min-w-0 flex-1 truncate">
                  {turn.playerName}
                </strong>
                <span className="max-w-[8rem] truncate text-xs text-muted-foreground">
                  {turn.actionType}
                </span>
                <span className="font-bold text-primary">{turn.score}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={exchangeOpen} onOpenChange={setExchangeOpen}>
        <DialogContent
          mobileCloseStyle="handle"
          className="w-[calc(100%-2rem)] max-w-md rounded-2xl"
        >
          <DialogHeader>
            <DialogTitle>Exchange tiles</DialogTitle>
            <DialogDescription>
              Select one or more tiles. The standard bag rule requires at least
              seven tiles remaining.
            </DialogDescription>
          </DialogHeader>
          <RackTileRow
            tiles={workingRack}
            variant="compact"
            showEmptySlots={false}
            selectedIndices={workingRack.flatMap((tile, index) =>
              exchangeSelection.includes(tile.id) ? [index] : [],
            )}
            ariaLabel="Tiles selected for exchange"
            className="mx-auto mt-2"
            onSelectIndex={(index) => {
              const tile = workingRack[index];
              if (!tile) return;
              setExchangeSelection((current) =>
                current.includes(tile.id)
                  ? current.filter((id) => id !== tile.id)
                  : current.length < 7
                    ? [...current, tile.id]
                    : current,
              );
            }}
          />
          <Button
            disabled={!exchangeSelection.length || actionLoading}
            onClick={submitExchange}
          >
            Exchange {exchangeSelection.length || ""}
          </Button>
        </DialogContent>
      </Dialog>
      {activeTypedRack &&
        (activeTypedRack.mode !== "replacement" ||
          (replenishmentAction && !dictionaryWarning)) && (
          <TypedRackSheet
            mode={activeTypedRack.mode}
            directReplacement={directReplenishment}
            value={activeTypedRack.value}
            bag={game.bag}
            rack={
              activeTypedRack.mode === "user-rack"
                ? knownUserRack
                : activeTypedRack.mode === "replacement"
                  ? replenishmentBaseRack
                  : []
            }
            limit={
              activeTypedRack.mode === "user-rack"
                ? userRackDrawLimit
                : activeTypedRack.mode === "replacement"
                  ? replacementCount
                  : 7
            }
            saving={actionLoading}
            feedback={feedback}
            onChange={(value) => {
              setFeedback("");
              setTypedRack({ ...activeTypedRack, value });
            }}
            onApply={(tileIds) =>
              void confirmBagSelection(activeTypedRack.mode, tileIds)
            }
            onBrowse={() => {
              closeTypedRack();
              openBagPicker(activeTypedRack.mode);
            }}
            onClose={
              directReplenishment ? cancelDirectReplenishment : closeTypedRack
            }
          />
        )}
      <Dialog
        open={Boolean(bagPickerMode && bagPickerMode !== "replacement")}
        onOpenChange={(open) => {
          if (!open) {
            setBagPickerMode(null);
            setBagSelection([]);
            clearSelectionPreview();
          }
        }}
      >
        <DialogContent className="w-full max-w-none rounded-t-3xl p-3 md:w-[calc(100%-2rem)] md:max-w-5xl md:rounded-2xl md:p-6">
          <DialogHeader className="pr-14 text-left">
            <DialogTitle className="text-xl font-semibold tracking-tight md:text-3xl">
              {bagPickerMode === "opponent-tiles"
                ? "Pick Tiles"
                : "Pick tiles for my rack"}
            </DialogTitle>
            <DialogDescription className="hidden md:block">
              {bagPickerMode === "opponent-tiles"
                ? "Select the opponent's current rack. A new selection replaces the previous observed rack. Only tiles placed on the board are removed from the bag."
                : `${game.bag.length} unseen tiles remain in the inventory.`}
            </DialogDescription>
          </DialogHeader>
          <div className="hidden h-px bg-border md:block" />
          <BagTilePicker
            bag={game.bag}
            board={game.board}
            rack={bagPickerMode === "user-rack" ? knownUserRack : []}
            selectedIds={bagSelection}
            selectionLimit={bagSelectionLimit}
            disabled={actionLoading}
            onToggle={toggleBagSelection}
          />
          <div
            className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2 text-sm"
            aria-live="polite"
          >
            <span className="font-semibold text-foreground">
              Selected tiles
            </span>
            <span className="font-bold text-primary">
              {bagSelection.length}/{bagSelectionLimit}
            </span>
          </div>
          {bagPickerMode === "user-rack" &&
            bagSelection.length !== bagSelectionLimit && (
              <p
                className="text-sm font-semibold text-amber-700"
                aria-live="polite"
              >
                Select exactly {bagSelectionLimit} tiles to continue.
              </p>
            )}
          {feedback && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700"
            >
              {feedback}
            </p>
          )}
          {bagPickerMode === "opponent-tiles" && !game.tileState && (
            <label className="hidden items-center gap-2 text-sm font-semibold text-muted-foreground md:flex">
              <input
                type="checkbox"
                checked={observedRackEmpty}
                onChange={(event) => setObservedRackEmpty(event.target.checked)}
              />
              Observed rack is empty after this play
            </label>
          )}
          <Button
            disabled={
              !bagSelection.length ||
              actionLoading ||
              (bagPickerMode === "user-rack" &&
                bagSelection.length !== userRackDrawLimit)
            }
            onClick={() => {
              if (bagPickerMode) {
                void confirmBagSelection(bagPickerMode, bagSelection);
              }
            }}
          >
            {bagPickerMode === "user-rack"
              ? `Place ${bagSelection.length || ""} on my rack`
              : `Replace with ${bagSelection.length || ""} opponent tile${bagSelection.length === 1 ? "" : "s"}`}
          </Button>
        </DialogContent>
      </Dialog>
      <Sheet
        open={isMobile && bagPickerMode === "replacement" && !dictionaryWarning}
        onOpenChange={(open) => {
          if (!open) closeReplacementBagPicker();
        }}
      >
        <SheetContent
          side="bottom"
          hideCloseButton={!directReplenishment}
          className="max-h-[92dvh] overflow-y-auto rounded-t-2xl p-4 sm:p-6"
        >
          <SheetHeader className="text-left">
            <SheetTitle>Confirm replenishment</SheetTitle>
            <SheetDescription className="hidden md:block">
              Check your current rack and preview before saving these tiles.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-5">{replenishmentPickerContent}</div>
        </SheetContent>
      </Sheet>
      <Dialog
        open={
          !isMobile && bagPickerMode === "replacement" && !dictionaryWarning
        }
        onOpenChange={(open) => {
          if (!open) closeReplacementBagPicker();
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] max-w-4xl rounded-2xl p-4 sm:p-6">
          <DialogHeader className="pr-14 text-left">
            <DialogTitle>Confirm replenishment</DialogTitle>
            <DialogDescription className="hidden md:block">
              Check your current rack and preview before saving these tiles.
            </DialogDescription>
          </DialogHeader>
          {replenishmentPickerContent}
        </DialogContent>
      </Dialog>
      <AlertDialog open={bagCountDialogOpen} onOpenChange={setBagCountDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Set physical bag count</AlertDialogTitle>
            <AlertDialogDescription>
              Enter the number of tiles physically left to draw. The remaining unseen tiles
              must fit the opponent's rack and any unentered starting tiles.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="grid gap-2 text-sm font-semibold">
            Physical tiles
            <input type="number" min={0} max={game.bag.length} step={1}
              className="rounded-md border bg-background px-3 py-2"
              value={physicalBagInput} onChange={(event) => setPhysicalBagInput(event.target.value)} />
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={bagStateLoading || physicalBagInput.trim() === "" ||
                !Number.isInteger(Number(physicalBagInput)) || Number(physicalBagInput) < 0 ||
                Number(physicalBagInput) > game.bag.length}
              onClick={(event) => {
                event.preventDefault();
                void updatePhysicalBagState(Number(physicalBagInput) === 0, Number(physicalBagInput));
              }}
            >Save count</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={bagEmptyConfirmationOpen}
        onOpenChange={setBagEmptyConfirmationOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Confirm the physical bag is empty
            </AlertDialogTitle>
            <AlertDialogDescription>
              This stops replacement draws even if unseen tiles remain in the
              inventory. Those tiles may still belong to the opponent's hidden
              rack. You can reopen the bag later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep bag state</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void updatePhysicalBagState(true)}
            >
              Confirm empty bag
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={passWarningOpen} onOpenChange={setPassWarningOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>This pass ends the game</AlertDialogTitle>
            <AlertDialogDescription>
              Both players have passed twice in succession. Continue and mark
              the game completed?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={() => submitPass(true)}>
              Continue and end game
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={Boolean(opponentPlayConfirmation)}
        onOpenChange={(open) => {
          if (!open) setOpponentPlayConfirmation(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit opponent play?</AlertDialogTitle>
            <AlertDialogDescription>
              Save {opponentPlayConfirmation?.playerName ?? "the opponent"}'s
              observed play for {opponentPlayConfirmation?.score ?? 0} points?
              Confirming will end the opponent's turn and return the game to
              your turn.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="rounded-xl border border-border bg-muted/40 px-3 py-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Played on board
              </p>
              <p className="mt-1 text-lg font-extrabold tracking-wide text-foreground">
                {opponentPlayConfirmation?.words.join(", ") || "Observed play"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {opponentPlayConfirmation?.input.placements?.length ?? 0} tile
                {(opponentPlayConfirmation?.input.placements?.length ?? 0) === 1
                  ? ""
                  : "s"}{" "}
                placed on the board
              </p>
            </div>
            {opponentPlayConfirmation?.unusedTiles.length ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                      Unused from selection
                    </p>
                    <p className="mt-1 text-sm text-amber-900">
                      These tiles stay in the tile bag.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-900">
                    {opponentPlayConfirmation.unusedTiles.length} tile
                    {opponentPlayConfirmation.unusedTiles.length === 1
                      ? ""
                      : "s"}
                  </span>
                </div>
                <RackTileRow
                  tiles={opponentPlayConfirmation.unusedTiles}
                  readOnly
                  showEmptySlots={false}
                  variant="compact"
                  ariaLabel="Unused observed tiles"
                  className="mt-3"
                />
              </div>
            ) : (
              <p className="rounded-xl bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                All selected tiles are placed on the board.
              </p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              disabled={actionLoading || !opponentPlayConfirmation}
              onClick={() => {
                if (!opponentPlayConfirmation) return;
                const confirmation = opponentPlayConfirmation;
                setOpponentPlayConfirmation(null);
                void runAction(confirmation.input, confirmation.successMessage);
              }}
            >
              Submit play
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DictionaryWarningDialog
        open={Boolean(dictionaryWarning)}
        issues={dictionaryWarning?.words ?? []}
        title="Word list warning"
        description={
          dictionaryWarning?.isOpponentPlay
            ? "These formed words were not found in either NWL or CSW. You can still submit this observed play."
            : "These formed words were not found in either NWL or CSW. You can continue and save this play anyway."
        }
        continueLabel={
          dictionaryWarning?.isOpponentPlay
            ? "Submit observed play"
            : dictionaryWarning?.input.replacementTileIds || !availableBagCount
              ? "Save play anyway"
              : "Continue to replenishment"
        }
        onOpenChange={(open) => {
          if (!open) setDictionaryWarning(null);
        }}
        onContinue={() => {
          if (!dictionaryWarning) return;
          const warning = dictionaryWarning;
          setDictionaryWarning(null);
          void runAction(
            { ...warning.input, allowUnknownWords: true },
            warning.successMessage,
            { rackCelebrationTileIds: warning.input.replacementTileIds },
          );
        }}
      />
      <AlertDialog open={resignOpen} onOpenChange={setResignOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resign this game?</AlertDialogTitle>
            <AlertDialogDescription>
              This ends the saved game immediately. Final-score adjustments are
              not applied yet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep playing</AlertDialogCancel>
            <AlertDialogAction onClick={resign}>Resign game</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DeleteGameDialog
        open={deleteOpen}
        gameLabel={`the game against ${game.opponentName}`}
        loading={deleteLoading}
        error={deleteError}
        onOpenChange={(open) => {
          if (!open && !deleteLoading) setDeleteOpen(false);
        }}
        onConfirm={() => void confirmDelete()}
      />
      <BlankTileDialog
        open={Boolean(wildcardKey)}
        onOpenChange={(open) => {
          if (!open) setWildcardKey(null);
        }}
        onSelect={chooseWildcardLetter}
      />
      {game.turns.length > 0 && (
        <section className="hidden rounded-2xl border border-border bg-card p-3 shadow-sm sm:block sm:p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Saved turns
          </p>
          <div className="mt-3 space-y-2">
            {orderedTurns.map((turn) => (
              <div
                key={turn.id}
                className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm"
              >
                <span className="w-8 text-xs text-muted-foreground">
                  #{turn.turnNumber}
                </span>
                <strong className="flex-1">{turn.playerName}</strong>
                <span className="text-xs text-muted-foreground">
                  {turn.actionType}
                  {turn.words.length ? ` · ${turn.words.join(", ")}` : ""}
                </span>
                <span className="font-bold text-primary">{turn.score}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PrototypeGame() {
  const [board, setBoard] = useState<Record<string, BoardTile>>({});
  const [moveMode, setMoveMode] = useState<"first" | "second" | null>(null);
  const [currentRack, setCurrentRack] = useState<Tile[]>([]);
  const [selectedRackId, setSelectedRackId] = useState<string | null>(null);
  const [pending, setPending] = useState<Record<string, BoardTile>>({});
  const [bagOpen, setBagOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exchangeOpen, setExchangeOpen] = useState(false);
  const [passOpen, setPassOpen] = useState(false);
  const [replenishOpen, setReplenishOpen] = useState(false);
  const [replenishCount, setReplenishCount] = useState(0);
  const [selectedMoveId, setSelectedMoveId] = useState<string | null>(null);
  const [draggedRackId, setDraggedRackId] = useState<string | null>(null);
  const [draggedPendingKey, setDraggedPendingKey] = useState<string | null>(
    null,
  );
  const [exchangeSelection, setExchangeSelection] = useState<string[]>([]);
  const [manualSelection, setManualSelection] = useState<string[]>([]);
  const [wildcardKey, setWildcardKey] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [feedback, setFeedback] = useState(
    "Choose a player, then add tiles to your rack.",
  );
  const [score, setScore] = useState(301);

  const validation = useMemo(
    () => validateMove(board, pending),
    [board, pending],
  );
  const counts = useMemo(
    () => getUnseenCounts({ ...board, ...pending }, currentRack, opponentRack),
    [board, pending, currentRack],
  );
  const remaining = Object.values(counts).reduce(
    (sum, count) => sum + count,
    0,
  );
  const isInitialPosition =
    !Object.keys(board).length && !Object.keys(pending).length;
  const selectedMove = moveHistory.find((move) => move.id === selectedMoveId);
  const activePersona =
    moveMode === "first"
      ? "Q with U"
      : moveMode === "second"
        ? "John Doe"
        : "No persona selected";
  const firstPlayerLabel =
    moveMode === "first"
      ? "You"
      : moveMode === "second"
        ? "Opponent"
        : "Player";
  const secondPlayerLabel =
    moveMode === "second"
      ? "You"
      : moveMode === "first"
        ? "Opponent"
        : "Player";
  const activeMoveLabel =
    moveMode === "first"
      ? "First Move"
      : moveMode === "second"
        ? "Second Move / Opponent"
        : "Choose a player";
  const drawCount = replenishCount;

  const placeTile = (row: number, col: number, rackId = selectedRackId) => {
    if (!Object.keys(board).length && !moveMode) {
      setFeedback(
        "Choose First Move or Second Move / Opponent before placing tiles.",
      );
      return;
    }
    const key = `${row},${col}`;
    if (pending[key]) {
      const tile = pending[key];
      if (tile.wildcard && tile.letter === "?") {
        setWildcardKey(key);
        return;
      }
      setPending((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
      setCurrentRack((current) => [
        ...current,
        {
          letter: tile.wildcard ? "?" : tile.letter,
          points: tile.points,
          id: `${tile.letter}-returned-${Date.now()}`,
          ...(tile.wildcard ? { wildcard: true } : {}),
        },
      ]);
      setFeedback("Pending tile removed. The move will be checked again.");
      return;
    }
    if (board[key]) {
      setFeedback("That square is already occupied.");
      return;
    }
    if (!rackId) {
      setFeedback("Choose a rack tile first.");
      return;
    }
    const tile = currentRack.find((item) => item.id === rackId);
    if (!tile) return;
    setPending((current) => ({
      ...current,
      [key]: {
        letter: tile.letter,
        points: tile.points,
        pending: true,
        ...(tile.wildcard ? { wildcard: true } : {}),
      },
    }));
    setCurrentRack((current) => current.filter((item) => item.id !== rackId));
    setSelectedRackId(null);
    if (tile.wildcard) setWildcardKey(key);
  };

  const movePendingTile = (fromKey: string, row: number, col: number) => {
    const toKey = `${row},${col}`;
    if (fromKey === toKey || board[toKey] || pending[toKey]) return;
    const tile = pending[fromKey];
    if (!tile) return;
    setPending((current) => {
      const next = { ...current };
      delete next[fromKey];
      next[toKey] = tile;
      return next;
    });
    if (wildcardKey === fromKey) setWildcardKey(toKey);
    setDraggedPendingKey(null);
    setFeedback("Pending tile moved. The move was validated again.");
  };

  const canDropOnBoard = (
    source: GameDragSource,
    row: number,
    col: number,
  ): boolean => {
    const key = `${row},${col}`;
    if (source.kind === "pending")
      return source.key === key || (!board[key] && !pending[key]);
    return !board[key] && !pending[key];
  };

  const canDropOnRack = (source: GameDragSource): boolean =>
    source.kind === "rack" || currentRack.length < 7;

  const pointerDrag = usePointerDragDrop<GameDragSource>({
    onDrop: (source, row, col) => {
      if (source.kind === "pending") movePendingTile(source.key, row, col);
      else placeTile(row, col, source.id);
      setDraggedRackId(null);
      setDraggedPendingKey(null);
    },
    canDropOnBoard,
    canDropOnRack,
    onInvalidDrop: () =>
      setFeedback("Drop the tile on a highlighted board square or rack slot."),
  });

  const chooseWildcardLetter = (letter: string) => {
    if (!wildcardKey) return;
    setPending((current) => {
      const tile = current[wildcardKey];
      if (!tile) return current;
      return { ...current, [wildcardKey]: { ...tile, letter } };
    });
    setWildcardKey(null);
    setFeedback(`Blank tile set to ${letter}. The move will be checked again.`);
  };

  const submitMove = () => {
    if (validation.status !== "valid") {
      setFeedback(validation.reason);
      return;
    }
    setReplenishCount(Object.keys(pending).length);
    setBoard((current) => ({ ...current, ...pending }));
    setPending({});
    setScore((current) => current + validation.score);
    setFeedback(
      `Move confirmed for ${validation.score} points. Choose how to replenish your rack.`,
    );
    setReplenishOpen(true);
  };

  const openAi = () => {
    setAiLoading(true);
    setTimeout(() => {
      setAiLoading(false);
      setAiOpen(true);
    }, 350);
  };

  const openRackSelection = () => {
    setReplenishCount(7);
    setManualSelection([]);
    setReplenishOpen(true);
  };

  const drawRandom = () => {
    const drawn = replacementTiles(drawCount, counts);
    setCurrentRack((current) => [...current, ...drawn].slice(0, 7));
    setReplenishOpen(false);
    setReplenishCount(0);
    setFeedback(
      `${drawn.length} tile${drawn.length === 1 ? "" : "s"} drawn from the remaining bag.`,
    );
  };

  const confirmManual = () => {
    const selected = manualSelection.map((letter, index) => ({
      letter,
      points: tilePoints[letter],
      id: `${letter}-picked-${Date.now()}-${index}`,
      ...(letter === "?" ? { wildcard: true } : {}),
    }));
    setCurrentRack((current) => [...current, ...selected].slice(0, 7));
    setManualSelection([]);
    setReplenishOpen(false);
    setReplenishCount(0);
    setFeedback("Your rack has been replenished from the tile bag.");
  };

  const shuffleRack = () =>
    setCurrentRack((current) => [...current].sort(() => Math.random() - 0.5));

  return (
    <div className="space-y-5 pb-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Q with U vs. John Doe</h1>
      </header>

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <main className="min-w-0 space-y-4">
          <ScoreStrip>
            <ScoreCard
              name="Q with U"
              score={String(score)}
              label={firstPlayerLabel}
              active={moveMode === "first"}
              side="start"
            />
            <ScoreCard
              name="John Doe"
              score="312"
              label={secondPlayerLabel}
              active={moveMode === "second"}
              side="end"
            />
          </ScoreStrip>
          <section className="rounded-2xl border border-border bg-card p-2 shadow-sm sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
              <div>
                <h2 className="text-lg font-bold">Build your word</h2>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${validation.status === "valid" ? "bg-emerald-100 text-emerald-700" : validation.status === "invalid" ? "bg-rose-100 text-rose-700" : "bg-muted text-muted-foreground"}`}
              >
                {validation.status === "valid"
                  ? "✓ Valid move"
                  : validation.status === "invalid"
                    ? "✕ Invalid move"
                    : "Ready"}
              </span>
            </div>
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-2">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Move position
              </span>
              <Button
                type="button"
                variant={moveMode === "first" ? "default" : "outline"}
                size="sm"
                className="h-8 rounded-md text-xs"
                onClick={() => {
                  setMoveMode("first");
                  if (isInitialPosition && !currentRack.length)
                    setFeedback("Choose tiles for Q with U’s rack.");
                }}
              >
                Q with U — First Move
              </Button>
              <Button
                type="button"
                variant={moveMode === "second" ? "default" : "outline"}
                size="sm"
                className="h-8 rounded-md text-xs"
                onClick={() => {
                  setMoveMode("second");
                  if (isInitialPosition && !currentRack.length)
                    setFeedback("Choose tiles for John Doe’s rack.");
                }}
              >
                John Doe — Second Move / Opponent
              </Button>
              <span className="ml-auto text-xs font-semibold text-primary">
                Playing as: {activePersona} · {activeMoveLabel}
              </span>
            </div>
            <ScrabbleBoard
              board={board}
              pending={pending}
              affectedKeys={validation.affectedKeys}
              validationStatus={validation.status}
              moveScore={validation.score}
              dragState={pointerDrag.dragState}
              onCellClick={placeTile}
              onPendingDragStart={setDraggedPendingKey}
              onPendingTilePointerDown={(key, event) =>
                pointerDrag.startPointerDrag({ kind: "pending", key }, event)
              }
              shouldSuppressClick={pointerDrag.consumeSuppressedClick}
              onCellDrop={(row, col) => {
                if (draggedPendingKey)
                  movePendingTile(draggedPendingKey, row, col);
                else if (draggedRackId) placeTile(row, col, draggedRackId);
                setDraggedRackId(null);
                setDraggedPendingKey(null);
              }}
            />
            <div
              className={`mt-2 rounded-lg px-3 py-2 text-xs ${validation.status === "valid" ? "bg-emerald-50 text-emerald-700" : validation.status === "invalid" ? "bg-rose-50 text-rose-700" : "bg-muted text-muted-foreground"}`}
              aria-live="polite"
            >
              {validation.status === "valid"
                ? `${validation.reason} Score: ${validation.score} points.`
                : validation.reason || feedback}
            </div>
          </section>
          <section className="rounded-2xl border border-border bg-card p-3 shadow-sm sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {activePersona} — Rack
                </p>
                <p className="text-sm text-muted-foreground">
                  {currentRack.length} tiles available
                </p>
              </div>
              {currentRack.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setCurrentRack((current) =>
                      [...current].sort((a, b) =>
                        a.letter.localeCompare(b.letter),
                      ),
                    )
                  }
                >
                  <RotateCcw className="h-4 w-4" /> Sort
                </Button>
              )}
            </div>
            {currentRack.length ? (
              <RackTileRow
                tiles={currentRack}
                selectedIndex={currentRack.findIndex(
                  (tile) => tile.id === selectedRackId,
                )}
                draggedIndex={currentRack.findIndex(
                  (tile) => tile.id === draggedRackId,
                )}
                dragTarget={pointerDrag.dragState?.target}
                ariaLabel={`${activePersona} rack tiles`}
                onPointerDown={(index, event) => {
                  const tile = currentRack[index];
                  if (tile) {
                    pointerDrag.startPointerDrag(
                      { kind: "rack", id: tile.id },
                      event,
                    );
                  }
                }}
                onSelectIndex={(index) => {
                  if (pointerDrag.consumeSuppressedClick()) return;
                  const tile = currentRack[index];
                  if (tile) setSelectedRackId(tile.id);
                }}
                onDragStart={(index) => {
                  const tile = currentRack[index];
                  if (tile) setDraggedRackId(tile.id);
                }}
                onDragEnd={() => setDraggedRackId(null)}
              />
            ) : (
              <div className="rounded-xl border border-dashed border-border p-4 text-center">
                {isInitialPosition ? (
                  <>
                    <p className="text-sm font-semibold">
                      {moveMode
                        ? `Choose tiles for ${activePersona}’s rack.`
                        : "Choose a player to get started."}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {moveMode
                        ? "Select tiles manually or draw a random rack."
                        : "Select Q with U or John Doe above, then choose your tiles."}
                    </p>
                    <div className="mt-3 flex justify-center">
                      <Button
                        size="sm"
                        onClick={openRackSelection}
                        disabled={!moveMode}
                      >
                        Set up rack
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Use Undo last tile to return a tile, or submit a valid move
                    to replenish your rack.
                  </p>
                )}
              </div>
            )}
          </section>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[auto_minmax(0,1fr)]">
            <Button
              variant="outline"
              className="h-11"
              onClick={() => setMenuOpen(true)}
            >
              <MenuIcon className="h-4 w-4" /> Menu
            </Button>
            <Button
              className="h-11 bg-primary text-sm font-extrabold hover:bg-primary/90 sm:text-base"
              disabled={validation.status !== "valid"}
              onClick={submitMove}
            >
              <Check className="h-4 w-4" /> Submit
            </Button>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 p-2">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="h-10 min-w-[5rem] flex-1 px-2 text-xs sm:text-sm"
                onClick={openAi}
                disabled={aiLoading}
              >
                <Sparkles className="h-4 w-4 shrink-0" />{" "}
                {aiLoading ? "Analyzing..." : "AI Hint"}
              </Button>
              <Button
                variant="outline"
                className="h-10 min-w-[5rem] flex-1 px-2 text-xs sm:text-sm"
                onClick={shuffleRack}
                disabled={!currentRack.length}
              >
                <Shuffle className="h-4 w-4 shrink-0" /> Shuffle
              </Button>
              <Button
                variant="outline"
                className="h-10 min-w-[5rem] flex-1 px-2 text-xs sm:text-sm"
                onClick={() => setBagOpen(true)}
                aria-label={`Tile Bag, ${remaining} tiles remaining`}
              >
                <TileBagIcon count={remaining} className="h-6 w-6" /> Tile Bag
              </Button>
            </div>
            <div className="mt-2 flex justify-end border-t border-border/70 pt-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={!Object.keys(pending).length}
                onClick={() => {
                  const keys = Object.keys(pending);
                  const key = keys[keys.length - 1];
                  if (!key) return;
                  const tile = pending[key];
                  setPending((current) => {
                    const next = { ...current };
                    delete next[key];
                    return next;
                  });
                  setCurrentRack((current) => [
                    ...current,
                    {
                      letter: tile.wildcard ? "?" : tile.letter,
                      points: tile.points,
                      id: `${tile.letter}-undo-${Date.now()}`,
                      ...(tile.wildcard ? { wildcard: true } : {}),
                    },
                  ]);
                  if (wildcardKey === key) setWildcardKey(null);
                }}
              >
                <Undo2 className="h-4 w-4" /> Undo last tile
              </Button>
            </div>
          </div>
        </main>

        <aside className="min-w-0 space-y-4">
          <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Move history
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Select a move to inspect its board moment.
            </p>
            <div className="mt-3 space-y-1">
              {moveHistory.map((move) => (
                <button
                  type="button"
                  key={move.id}
                  onClick={() => setSelectedMoveId(move.id)}
                  className="flex w-full items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-left hover:border-primary/20 hover:bg-primary/5"
                >
                  <span className="w-5 text-[10px] text-muted-foreground">
                    {move.turn}
                  </span>
                  <strong className="flex-1 text-xs">{move.word}</strong>
                  <span className="text-xs font-bold text-primary">
                    {move.score}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {move.time}
                  </span>
                </button>
              ))}
            </div>
          </section>
          <div className="grid grid-cols-2 gap-3">
            <Info label="Language" value="English" />
            <Info label="Dictionary" value="Collins Scrabble" />
            <Info label="Tiles left" value={String(remaining)} />
          </div>
        </aside>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>Game menu</SheetTitle>
            <SheetDescription>
              Secondary actions for this turn.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Button variant="outline" asChild>
              <Link to="/games" onClick={() => setMenuOpen(false)}>
                Show all games
              </Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setMenuOpen(false);
                setPassOpen(true);
              }}
            >
              <Hand className="h-4 w-4" /> Pass turn
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setMenuOpen(false);
                setExchangeOpen(true);
              }}
            >
              <Shuffle className="h-4 w-4" /> Exchange tiles
            </Button>
          </div>
        </SheetContent>
      </Sheet>
      <Sheet open={bagOpen} onOpenChange={setBagOpen}>
        <SheetContent
          side="right"
          className="w-full overflow-y-auto sm:max-w-md"
        >
          <SheetHeader>
            <SheetTitle>Tile bag</SheetTitle>
            <SheetDescription>
              {remaining} unseen tiles remain after the visible board and racks.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 grid grid-cols-3 gap-2">
            <Info label="Total" value={String(remaining)} />
            <Info
              label="Vowels"
              value={String(
                ["A", "E", "I", "O", "U"].reduce(
                  (sum, letter) => sum + counts[letter],
                  0,
                ),
              )}
            />
            <Info label="Blanks" value={String(counts["?"])} />
          </div>
          <div className="mt-6 grid grid-cols-5 gap-2">
            {Object.entries(counts).map(([letter, count]) => (
              <div
                key={letter}
                className={`rounded-lg border p-2 text-center ${count ? "border-[#d6b477] bg-tile text-[#2e2d38]" : "border-border bg-muted text-muted-foreground"}`}
              >
                <strong className="text-lg">{letter}</strong>
                <p className="text-[10px] font-bold">{count} left</p>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
      <Sheet open={aiOpen} onOpenChange={setAiOpen}>
        <SheetContent
          side="right"
          className="w-full overflow-y-auto sm:max-w-md"
        >
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> AI Hint
            </SheetTitle>
            <SheetDescription>
              Top 5 legal moves for the current board and rack. Suggestions are
              informational only.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-2">
            {suggestions.map((suggestion, index) => (
              <div
                key={suggestion.word}
                className={`w-full rounded-xl border p-3 ${index === 0 ? "border-primary/30 bg-primary/5" : "border-border"}`}
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-7 w-7 place-items-center rounded bg-primary text-xs font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                  <strong className="flex-1">{suggestion.word}</strong>
                  <span className="font-bold text-primary">
                    {suggestion.score} pts
                  </span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {suggestion.usage} · {suggestion.note}
                </div>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
      <BlankTileDialog
        open={Boolean(wildcardKey)}
        onOpenChange={(open) => {
          if (!open) setWildcardKey(null);
        }}
        onSelect={chooseWildcardLetter}
      />
      <Dialog open={replenishOpen} onOpenChange={setReplenishOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {!currentRack.length && isInitialPosition
                ? "Build your rack"
                : "Move submitted successfully"}
            </DialogTitle>
            <DialogDescription>
              {!currentRack.length && isInitialPosition
                ? `Choose ${drawCount} tiles for ${activePersona} using manual selection or Random Tiles.`
                : `${drawCount} tile${drawCount === 1 ? "" : "s"} played. Pick ${drawCount} tile${drawCount === 1 ? "" : "s"} from the remaining bag, or draw randomly.`}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <Button onClick={drawRandom}>Random Tiles</Button>
            <div>
              <p className="mb-2 text-sm font-semibold">
                Manual tile selection{" "}
                {manualSelection.length
                  ? `(${manualSelection.length}/${drawCount})`
                  : ""}
              </p>
              <div className="grid grid-cols-6 gap-1">
                {Object.entries(counts).map(([letter, count]) => (
                  <button
                    type="button"
                    key={letter}
                    disabled={
                      !count ||
                      manualSelection.length >= drawCount ||
                      manualSelection.filter(
                        (selectedLetter) => selectedLetter === letter,
                      ).length >= count
                    }
                    onClick={() =>
                      setManualSelection((current) => [...current, letter])
                    }
                    className="rounded border border-[#d6b477] bg-tile py-2 text-sm font-bold text-[#2e2d38] disabled:opacity-40"
                  >
                    {letter}
                    <small className="block text-[9px]">
                      {count -
                        manualSelection.filter(
                          (selectedLetter) => selectedLetter === letter,
                        ).length}
                    </small>
                  </button>
                ))}
              </div>
            </div>
            <Button
              variant="secondary"
              disabled={manualSelection.length !== drawCount}
              onClick={confirmManual}
            >
              Confirm Selection
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <AlertDialog open={passOpen} onOpenChange={setPassOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Pass this turn?</AlertDialogTitle>
            <AlertDialogDescription>
              Your pending move will be cleared.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep playing</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setPending({});
                setWildcardKey(null);
                setPassOpen(false);
              }}
            >
              Pass turn
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={exchangeOpen} onOpenChange={setExchangeOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Exchange tiles</AlertDialogTitle>
            <AlertDialogDescription>
              Select up to seven rack tiles to return to the bag.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <RackTileRow
            tiles={currentRack}
            variant="compact"
            showEmptySlots={false}
            selectedIndices={currentRack.flatMap((tile, index) =>
              exchangeSelection.includes(tile.id) ? [index] : [],
            )}
            ariaLabel="Tiles selected for exchange"
            className="mx-auto mt-2"
            onSelectIndex={(index) => {
              const tile = currentRack[index];
              if (!tile) return;
              setExchangeSelection((current) =>
                current.includes(tile.id)
                  ? current.filter((id) => id !== tile.id)
                  : current.length < 7
                    ? [...current, tile.id]
                    : current,
              );
            }}
          />
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setExchangeSelection([])}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={!exchangeSelection.length}
              onClick={() => {
                const replacement = replacementTiles(
                  exchangeSelection.length,
                  counts,
                );
                setCurrentRack((current) => [
                  ...current.filter(
                    (tile) => !exchangeSelection.includes(tile.id),
                  ),
                  ...replacement,
                ]);
                setExchangeSelection([]);
                setExchangeOpen(false);
              }}
            >
              Exchange {exchangeSelection.length || ""}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog
        open={Boolean(selectedMove)}
        onOpenChange={(open) => {
          if (!open) setSelectedMoveId(null);
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {selectedMove?.word} · {selectedMove?.score} points
            </DialogTitle>
            <DialogDescription>
              {selectedMove?.player} played this move on turn{" "}
              {selectedMove?.turn}.
            </DialogDescription>
          </DialogHeader>
          {selectedMove && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Info label="Direction" value={selectedMove.direction} />
                <Info label="Position" value={selectedMove.position} />
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedMove.tiles.map((letter, index) => (
                  <span
                    key={`${letter}-${index}`}
                    className="grid h-11 w-9 place-items-center rounded-lg border border-[#d6b477] bg-tile text-lg font-extrabold text-[#2e2d38]"
                  >
                    {letter}
                  </span>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ScoreCard({
  name,
  score,
  label,
  active = false,
  side = "start",
}: {
  name: string;
  score: string;
  label: string;
  active?: boolean;
  side?: "start" | "end";
}) {
  const isEnd = side === "end";

  return (
    <div
      className={`relative min-w-0 overflow-hidden rounded-2xl border p-2.5 transition sm:p-3 ${active ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/20 ring-2 ring-primary/20" : "border-border bg-card text-foreground"}`}
    >
      <div
        className={`flex min-w-0 items-center gap-2 sm:gap-3 ${isEnd ? "flex-row-reverse" : ""}`}
      >
        <div
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold sm:h-10 sm:w-10 ${active ? "bg-primary-foreground/15 text-primary-foreground" : "bg-primary/10 text-primary"}`}
        >
          {name[0]?.toUpperCase() ?? "?"}
        </div>
        <div className={`min-w-0 flex-1 ${isEnd ? "text-right" : ""}`}>
          <p
            className={`text-[10px] ${active ? "text-primary-foreground/75" : "text-muted-foreground"}`}
          >
            {label}
          </p>
          <FittedPlayerName name={name} />
        </div>
        <div className="shrink-0 text-right">
          {active && (
            <span className="hidden text-[9px] font-extrabold uppercase tracking-[0.16em] text-primary-foreground/75 sm:block">
              Active
            </span>
          )}
          <strong className="text-xl sm:text-2xl">{score}</strong>
        </div>
      </div>
    </div>
  );
}

function FittedPlayerName({ name }: { name: string }) {
  const nameRef = useRef<HTMLParagraphElement>(null);
  const [displayName, setDisplayName] = useState(name);

  useEffect(() => {
    const element = nameRef.current;
    if (!element) return;

    const words = name.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      setDisplayName("");
      return;
    }

    const fitName = () => {
      const availableWidth = element.clientWidth;
      if (!availableWidth) return;

      const context = document.createElement("canvas").getContext("2d");
      if (!context) return;

      const styles = window.getComputedStyle(element);
      context.font = `${styles.fontStyle} ${styles.fontWeight} ${styles.fontSize} ${styles.fontFamily}`;

      let fittedName = words[0];
      for (const word of words.slice(1)) {
        const candidate = `${fittedName} ${word}`;
        if (context.measureText(candidate).width > availableWidth) break;
        fittedName = candidate;
      }

      setDisplayName(fittedName);
    };

    fitName();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(fitName);
    observer.observe(element);
    return () => observer.disconnect();
  }, [name]);

  return (
    <p
      ref={nameRef}
      title={displayName === name ? undefined : name}
      aria-label={name}
      className="min-w-0 truncate whitespace-nowrap text-sm font-semibold leading-tight"
    >
      {displayName}
    </p>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted p-3">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-bold">{value}</p>
    </div>
  );
}
