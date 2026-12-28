import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Layers, Minus, X, Grip, Maximize2 } from "lucide-react";
import {
  readWorkspacePosition,
  saveWorkspacePosition,
  setWorkspaceEnabled,
  useWorkspaceDevice,
  useWorkspaceEnabled,
  WORKSPACE_FRAME_PARAM,
  type WorkspacePosition,
} from "@/lib/floating-workspace";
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
  const [hasPage, setHasPage] = useState(false);
  const [bounds, setBounds] = useState<Bounds>(() => initialBounds());
  const [wide, setWide] = useState(() => window.innerWidth >= 768);
  const [dragging, setDragging] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const bubble = useRef<HTMLButtonElement>(null);
  const openRef = useRef(open);
  const pageRef = useRef(hasPage);
  const gesture = useRef<{
    kind: "bubble" | "panel" | "resize";
    id: number;
    x: number;
    y: number;
    moved: boolean;
    bounds: Bounds;
  } | null>(null);
  const suppressClick = useRef(false);
  openRef.current = open;
  pageRef.current = hasPage;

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
    setHasPage(false);
    requestAnimationFrame(() => bubble.current?.focus({ preventScroll: true }));
  }, [canDiscard]);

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
      setHasPage(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!device && open) setOpen(false);
  }, [device, open]);

  useEffect(() => {
    const message = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== frame.current?.contentWindow
      )
        return;
      if (event.data?.type === "scrabble-workspace-route")
        setHasPage(Boolean(event.data.hasPage));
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
    gesture.current = {
      kind,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      bounds,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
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
      setPosition({
        side: event.clientX < window.innerWidth / 2 ? "left" : "right",
        y: clamp(
          (event.clientY - 28) / Math.max(1, window.innerHeight - 56),
          0,
          1,
        ),
      });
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
    if (current.kind === "bubble" && current.moved) {
      suppressClick.current = true;
      // Compute from the release point so the final position is saved even before React renders.
      const next: WorkspacePosition = {
        side: event.clientX < window.innerWidth / 2 ? "left" : "right",
        y: clamp(
          (event.clientY - 28) / Math.max(1, window.innerHeight - 56),
          0,
          1,
        ),
      };
      setPosition(next);
      saveWorkspacePosition(next);
    }
    gesture.current = null;
    setDragging(false);
  }

  if (!enabled) return null;

  const bubbleTop = clamp(
    position.y * (window.innerHeight - 56),
    8,
    window.innerHeight - 64,
  );
  return (
    <>
      {device && !open && (
        <button
          ref={bubble}
          type="button"
          className="workspace-bubble"
          aria-label="Open floating workspace"
          title="Open floating workspace"
          style={{
            top: bubbleTop,
            [position.side]: "max(8px, env(safe-area-inset-left))",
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
          <Layers aria-hidden="true" />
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
                <span>Floating workspace</span>
              </div>
              <button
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
            <iframe
              ref={frame}
              title="Floating workspace page"
              src={`/?${WORKSPACE_FRAME_PARAM}=1`}
              className="workspace-frame"
            />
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
