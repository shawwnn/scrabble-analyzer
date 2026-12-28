import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowLeft,
  LayoutGrid,
  Layers,
  Minus,
  X,
  Grip,
  Maximize2,
} from "lucide-react";
import {
  readWorkspacePosition,
  saveWorkspacePosition,
  setWorkspaceEnabled,
  useWorkspaceDevice,
  useWorkspaceEnabled,
  WORKSPACE_FRAME_PARAM,
  WORKSPACE_PAGE_PARAM,
  WORKSPACE_PICKER_PATH,
  isWorkspacePagePath,
  type WorkspacePosition,
} from "@/lib/floating-workspace";
import { workspacePageIcon } from "@/lib/workspace-pages";
import {
  BUBBLE_SIZE,
  DOCK_MARGIN,
  dockTop,
  resolveWorkspaceDock,
  visibleDockRects,
  type DockRect,
} from "@/lib/workspace-docking";
import "./floating-workspace.css";

type Bounds = { x: number; y: number; width: number; height: number };
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, Math.max(min, max)));

function fitBounds(bounds: Bounds): Bounds {
  const width = clamp(
    bounds.width,
    Math.min(360, window.innerWidth - 16),
    window.innerWidth - 16,
  );
  const height = clamp(
    bounds.height,
    Math.min(360, window.innerHeight - 16),
    window.innerHeight - 16,
  );
  return {
    width,
    height,
    x: clamp(bounds.x, 8, window.innerWidth - width - 8),
    y: clamp(bounds.y, 8, window.innerHeight - height - 8),
  };
}

function initialBounds(): Bounds {
  const width = Math.min(760, window.innerWidth - 32);
  const height = Math.min(850, window.innerHeight - 32);
  return fitBounds({
    width,
    height,
    x: (window.innerWidth - width) / 2,
    y: (window.innerHeight - height) / 2,
  });
}

export default function FloatingWorkspace() {
  const device = useWorkspaceDevice();
  const enabled = useWorkspaceEnabled();
  const [position, setPosition] = useState(readWorkspacePosition);
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [activePage, setActivePage] = useState(WORKSPACE_PICKER_PATH);
  const [visitedPages, setVisitedPages] = useState<string[]>([
    WORKSPACE_PICKER_PATH,
  ]);
  const [headers, setHeaders] = useState<
    Record<
      string,
      {
        title: string;
        path: string;
        isPicker: boolean;
        canGoBack: boolean;
        pickerOpen: boolean;
      }
    >
  >({});
  const [bounds, setBounds] = useState<Bounds>(() => initialBounds());
  const [wide, setWide] = useState(() => window.innerWidth >= 768);
  const [dragging, setDragging] = useState(false);
  const [dockPosition, setDockPosition] = useState(position);
  const [dragPoint, setDragPoint] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [dockPreview, setDockPreview] = useState<WorkspacePosition | null>(
    null,
  );
  const protectedRects = useRef<DockRect[]>([]);
  const frames = useRef(new Map<string, HTMLIFrameElement>());
  const activePageRef = useRef(activePage);
  const bubble = useRef<HTMLButtonElement>(null);
  const collapseButton = useRef<HTMLButtonElement>(null);
  const pageRef = useRef(false);
  const gesture = useRef<{
    kind: "bubble" | "panel" | "resize";
    id: number;
    x: number;
    y: number;
    moved: boolean;
    bounds: Bounds;
  } | null>(null);
  const suppressClick = useRef(false);
  activePageRef.current = activePage;
  pageRef.current = visitedPages.some((path) => path !== WORKSPACE_PICKER_PATH);

  const collapse = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => bubble.current?.focus({ preventScroll: true }));
  }, []);

  const canDiscard = useCallback(
    () =>
      !pageRef.current ||
      window.confirm(
        "Close the floating workspace? Any unsaved work inside it will be discarded.",
      ),
    [],
  );

  const close = useCallback(() => {
    if (!canDiscard()) return;
    setOpen(false);
    setStarted(false);
    setActivePage(WORKSPACE_PICKER_PATH);
    setVisitedPages([WORKSPACE_PICKER_PATH]);
    setHeaders({});
    requestAnimationFrame(() => bubble.current?.focus({ preventScroll: true }));
  }, [canDiscard]);

  useEffect(() => {
    if (!enabled || !device || open || dragPoint) return;
    const root = document.getElementById("workspace-background");
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const viewport = {
          width: window.innerWidth,
          height: window.innerHeight,
        };
        const next = resolveWorkspaceDock(
          position,
          viewport,
          visibleDockRects(root, viewport),
        );
        setDockPosition((current) =>
          current.side === next.side && Math.abs(current.y - next.y) < 0.001
            ? current
            : next,
        );
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    const observer = root ? new MutationObserver(update) : null;
    if (root) observer?.observe(root, { childList: true, subtree: true });
    const resizeObserver =
      root && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(update)
        : null;
    if (root) resizeObserver?.observe(root);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      observer?.disconnect();
      resizeObserver?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enabled, device, open, position, dragPoint]);

  useEffect(() => {
    const resize = () => {
      setWide(window.innerWidth >= 768);
      setBounds((previous) => fitBounds(previous));
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useEffect(() => {
    const beforeChange = (event: Event) => {
      const change = event as CustomEvent<{ enabled: boolean }>;
      if (!change.detail.enabled && started && !canDiscard())
        event.preventDefault();
    };
    window.addEventListener("floating-workspace-before-change", beforeChange);
    return () =>
      window.removeEventListener(
        "floating-workspace-before-change",
        beforeChange,
      );
  }, [started, canDiscard]);

  useEffect(() => {
    if (!enabled) {
      setOpen(false);
      setStarted(false);
      setActivePage(WORKSPACE_PICKER_PATH);
      setVisitedPages([WORKSPACE_PICKER_PATH]);
      setHeaders({});
    }
  }, [enabled]);

  useEffect(() => {
    if (!device && open) setOpen(false);
  }, [device, open]);

  useEffect(() => {
    const message = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const sender = [...frames.current].find(
        ([, node]) => node.contentWindow === event.source,
      )?.[0];
      if (!sender) return;
      if (
        event.data?.type === "scrabble-workspace-header" &&
        typeof event.data.title === "string" &&
        typeof event.data.isPicker === "boolean"
      ) {
        const { title, path, isPicker, canGoBack, pickerOpen } = event.data;
        setHeaders((current) => ({
          ...current,
          [sender]: {
            title,
            path: typeof path === "string" ? path : sender,
            isPicker,
            canGoBack: Boolean(canGoBack),
            pickerOpen: Boolean(pickerOpen),
          },
        }));
        return;
      }
      if (sender !== activePageRef.current) return;
      if (event.data?.type === "scrabble-workspace-open-page") {
        const path = event.data.path;
        if (path === WORKSPACE_PICKER_PATH || isWorkspacePagePath(path)) {
          setVisitedPages((pages) =>
            pages.includes(path) ? pages : [...pages, path],
          );
          setActivePage(path);
        }
      }
      if (event.data?.type === "scrabble-workspace-collapse") collapse();
      if (
        event.data?.type === "scrabble-workspace-set-enabled" &&
        typeof event.data.enabled === "boolean"
      ) {
        setWorkspaceEnabled(event.data.enabled);
      }
    };
    const preference = (event: StorageEvent) => {
      // The preference hook handles storage changes from other tabs.
      if (event.key === "scrabble-floating-workspace-position")
        setPosition(readWorkspacePosition());
    };
    window.addEventListener("message", message);
    window.addEventListener("storage", preference);
    return () => {
      window.removeEventListener("message", message);
      window.removeEventListener("storage", preference);
    };
  }, [collapse]);

  useEffect(() => {
    if (!open || !device) return;
    collapseButton.current?.focus({ preventScroll: true });
    const background = document.getElementById("workspace-background");
    if (!wide && background) background.inert = true;
    return () => {
      if (background) background.inert = false;
    };
  }, [open, device, wide]);

  useEffect(() => {
    if (!open || !device) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) collapse();
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [open, device, collapse]);

  function start(
    event: ReactPointerEvent<HTMLElement>,
    kind: "bubble" | "panel" | "resize",
  ) {
    if (event.button !== 0) return;
    if (kind === "bubble") suppressClick.current = false;
    gesture.current = {
      kind,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      bounds,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (kind === "bubble") {
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      protectedRects.current = visibleDockRects(
        document.getElementById("workspace-background"),
        viewport,
      );
    }
  }

  function move(event: ReactPointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved && Math.hypot(dx, dy) < 5) return;
    current.moved = true;
    setDragging(true);
    if (current.kind === "bubble") {
      setDragPoint({
        x: clamp(
          event.clientX - BUBBLE_SIZE / 2,
          0,
          window.innerWidth - BUBBLE_SIZE,
        ),
        y: clamp(
          event.clientY - BUBBLE_SIZE / 2,
          0,
          window.innerHeight - BUBBLE_SIZE,
        ),
      });
      setDockPreview(
        resolveWorkspaceDock(
          {
            side: event.clientX < window.innerWidth / 2 ? "left" : "right",
            y: clamp(
              (event.clientY - BUBBLE_SIZE / 2) /
                Math.max(1, window.innerHeight - BUBBLE_SIZE),
              0,
              1,
            ),
          },
          { width: window.innerWidth, height: window.innerHeight },
          protectedRects.current,
        ),
      );
    } else if (current.kind === "panel") {
      setBounds(
        fitBounds({
          ...current.bounds,
          x: current.bounds.x + dx,
          y: current.bounds.y + dy,
        }),
      );
    } else {
      setBounds(
        fitBounds({
          ...current.bounds,
          width: current.bounds.width + dx,
          height: current.bounds.height + dy,
        }),
      );
    }
  }

  function finish(event: ReactPointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    if (
      current.kind === "bubble" &&
      current.moved &&
      event.type !== "pointercancel"
    ) {
      suppressClick.current = true;
      // Compute from the release point so the final position is saved even before React renders.
      const next = resolveWorkspaceDock(
        {
          side: event.clientX < window.innerWidth / 2 ? "left" : "right",
          y: clamp(
            (event.clientY - BUBBLE_SIZE / 2) /
              Math.max(1, window.innerHeight - BUBBLE_SIZE),
            0,
            1,
          ),
        },
        { width: window.innerWidth, height: window.innerHeight },
        protectedRects.current,
      );
      setDockPosition(next);
      setPosition(next);
      saveWorkspacePosition(next);
    }
    gesture.current = null;
    setDragPoint(null);
    setDockPreview(null);
    setDragging(false);
  }

  function sendCommand(type: string) {
    frames.current
      .get(activePage)
      ?.contentWindow?.postMessage({ type }, window.location.origin);
  }

  const header = headers[activePage];
  const title =
    header?.title ??
    (activePage === WORKSPACE_PICKER_PATH ? "Choose a page" : "Loading page…");

  const BubbleIcon = workspacePageIcon(header?.path ?? activePage);
  const retainedCount = visitedPages.filter(
    (path) => path !== WORKSPACE_PICKER_PATH,
  ).length;

  if (!device || !enabled) return null;

  const edgeLeft = (side: WorkspacePosition["side"]) =>
    side === "left"
      ? `max(${DOCK_MARGIN}px, env(safe-area-inset-left))`
      : `calc(100vw - ${BUBBLE_SIZE}px - max(${DOCK_MARGIN}px, env(safe-area-inset-right)))`;
  const bubbleTop = dockTop(dockPosition, window.innerHeight);
  return (
    <>
      {device && !open && dockPreview && (
        <div
          className="workspace-dock-preview"
          aria-hidden="true"
          style={{
            left: edgeLeft(dockPreview.side),
            top: dockTop(dockPreview, window.innerHeight),
          }}
        />
      )}
      {device && !open && (
        <button
          ref={bubble}
          type="button"
          className="workspace-bubble"
          aria-label="Open floating workspace"
          title={
            retainedCount
              ? `Open floating workspace · ${title}`
              : "Open floating workspace"
          }
          aria-describedby="workspace-bubble-description"
          data-dragging={Boolean(dragPoint)}
          style={{
            top: dragPoint?.y ?? bubbleTop,
            left: dragPoint?.x ?? edgeLeft(dockPosition.side),
          }}
          onPointerDown={(event) => start(event, "bubble")}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          onClick={() => {
            if (suppressClick.current) {
              suppressClick.current = false;
              return;
            }
            setStarted(true);
            setOpen(true);
          }}
        >
          <BubbleIcon aria-hidden="true" />
          {retainedCount > 1 && (
            <span className="workspace-bubble-count" aria-hidden="true">
              {retainedCount}
            </span>
          )}
          <span id="workspace-bubble-description" className="sr-only">
            {title}. {retainedCount} {retainedCount === 1 ? "page" : "pages"}{" "}
            retained.
          </span>
        </button>
      )}
      {started && (
        <div
          className="workspace-layer"
          hidden={!open || !device}
          data-wide={wide}
          data-dragging={dragging}
        >
          {!wide && (
            <button
              type="button"
              className="workspace-backdrop"
              aria-label="Collapse floating workspace"
              onClick={collapse}
            />
          )}
          <section
            role="dialog"
            aria-label="Floating workspace"
            aria-modal={!wide}
            className="workspace-panel"
            style={
              wide
                ? {
                    left: bounds.x,
                    top: bounds.y,
                    width: bounds.width,
                    height: bounds.height,
                  }
                : undefined
            }
          >
            <header className="workspace-panel-header">
              {header?.canGoBack && (
                <button
                  type="button"
                  aria-label="Go back"
                  title="Go back"
                  onClick={() => sendCommand("scrabble-workspace-back")}
                >
                  <ArrowLeft />
                </button>
              )}
              <div
                className="workspace-panel-grip"
                title={wide ? "Drag to move workspace" : undefined}
                onPointerDown={
                  wide ? (event) => start(event, "panel") : undefined
                }
                onPointerMove={move}
                onPointerUp={finish}
                onPointerCancel={finish}
              >
                <Grip aria-hidden="true" />
                <h1 className="workspace-panel-title">{title}</h1>
              </div>
              {activePage !== WORKSPACE_PICKER_PATH && (
                <button
                  type="button"
                  aria-label={header?.pickerOpen ? "Return to page" : "Pages"}
                  title={header?.pickerOpen ? "Return to page" : "Pages"}
                  aria-pressed={Boolean(header?.pickerOpen)}
                  onClick={() =>
                    sendCommand("scrabble-workspace-toggle-picker")
                  }
                >
                  <LayoutGrid />
                </button>
              )}
              <button
                ref={collapseButton}
                type="button"
                aria-label="Collapse floating workspace"
                title="Collapse"
                onClick={collapse}
              >
                <Minus />
              </button>
              <button
                type="button"
                aria-label="Close floating workspace"
                title="Close"
                onClick={close}
              >
                <X />
              </button>
            </header>
            {visitedPages.map((path) => (
              <iframe
                key={path}
                ref={(node) => {
                  if (node) frames.current.set(path, node);
                  else frames.current.delete(path);
                }}
                title="Floating workspace page"
                src={`/?${WORKSPACE_FRAME_PARAM}=1${path === WORKSPACE_PICKER_PATH ? "" : `&${WORKSPACE_PAGE_PARAM}=${encodeURIComponent(path)}`}`}
                className="workspace-frame"
                hidden={path !== activePage}
              />
            ))}
            {wide && (
              <button
                type="button"
                className="workspace-resize"
                aria-label="Resize floating workspace"
                title="Drag to resize"
                onPointerDown={(event) => start(event, "resize")}
                onPointerMove={move}
                onPointerUp={finish}
                onPointerCancel={finish}
                onKeyDown={(event) => {
                  const delta = event.shiftKey ? 40 : 16;
                  if (
                    ![
                      "ArrowLeft",
                      "ArrowRight",
                      "ArrowUp",
                      "ArrowDown",
                    ].includes(event.key)
                  )
                    return;
                  event.preventDefault();
                  setBounds((b) =>
                    fitBounds({
                      ...b,
                      width:
                        b.width +
                        (event.key === "ArrowRight"
                          ? delta
                          : event.key === "ArrowLeft"
                            ? -delta
                            : 0),
                      height:
                        b.height +
                        (event.key === "ArrowDown"
                          ? delta
                          : event.key === "ArrowUp"
                            ? -delta
                            : 0),
                    }),
                  );
                }}
              >
                <Maximize2 aria-hidden="true" />
              </button>
            )}
          </section>
        </div>
      )}
    </>
  );
}
