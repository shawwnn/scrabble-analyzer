import { ArrowLeft, ChevronRight, Menu, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useIsTablet } from "@/hooks/use-tablet";

export type MobileBoardAction = {
  id: string;
  label: string;
  description?: string;
  icon: LucideIcon;
  disabled?: boolean;
  destructive?: boolean;
  busy?: boolean;
  onSelect: () => void;
};

export type MobileBoardActionGroup = {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  actions: MobileBoardAction[];
};

type MobileBoardTrailingAction = {
  id: string;
  label: string;
  shortLabel?: string;
  showLabelOnDark?: boolean;
  icon: LucideIcon;
  iconNode?: ReactNode;
  busy?: boolean;
  onClick: () => void;
  disabled?: boolean;
  tone?: "default" | "opponent" | "analysis";
  title?: string;
};

type Props = {
  mobileBreakpoint?: "md" | "lg" | "xl";
  compactOnTablet?: boolean;
  menuAsDrawer?: boolean;
  sticky?: boolean;
  mobileLayout?: "stacked" | "single-row" | "compact-row";
  primaryFirst?: boolean;
  hintBeforeSecondary?: boolean;
  secondaryActions?: Array<{
    id: string;
    label: string;
    icon: LucideIcon;
    onClick: () => void;
    disabled?: boolean;
    tone?: "default" | "opponent";
    title?: string;
  }>;
  secondary?: {
    id?: string;
    label: string;
    shortLabel?: string;
    iconOnly?: boolean;
    textOnly?: boolean;
    icon: LucideIcon;
    onClick: () => void;
    disabled?: boolean;
    tone?: "default" | "opponent" | "analysis";
    title?: string;
  };
  trailing?: MobileBoardTrailingAction;
  trailingActions?: MobileBoardTrailingAction[];
  primary: {
    id?: string;
    label: string;
    busyLabel?: string;
    busy?: boolean;
    disabled?: boolean;
    icon: LucideIcon;
    iconOnly?: boolean;
    hideIcon?: boolean;
    tone?: "analysis";
    onClick: () => void;
  };
  groups: MobileBoardActionGroup[];
  indicator?: ReactNode;
  hint?: ReactNode;
  status?: ReactNode;
};

export default function MobileBoardActionBar({
  mobileBreakpoint = "md",
  compactOnTablet = false,
  menuAsDrawer = false,
  sticky = false,
  mobileLayout = "stacked",
  primaryFirst = false,
  hintBeforeSecondary = false,
  secondaryActions = [],
  secondary,
  trailing,
  trailingActions = [],
  primary,
  groups,
  indicator,
  hint,
  status,
}: Props) {
  const isTablet = useIsTablet();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuGroup, setMenuGroup] = useState<string | null>(null);
  const menuLevel = groups.find(group => group.id === menuGroup);
  const PrimaryIcon = primary.icon;
  const SecondaryIcon = secondary?.icon;
  const MenuRoot = menuAsDrawer ? Drawer : Sheet;
  const MenuContent = menuAsDrawer ? DrawerContent : SheetContent;
  const MenuHeader = menuAsDrawer ? DrawerHeader : SheetHeader;
  const MenuTitle = menuAsDrawer ? DrawerTitle : SheetTitle;
  const MenuDescription = menuAsDrawer ? DrawerDescription : SheetDescription;
  const isSingleRow = mobileLayout !== "stacked";
  const isCompactRow = mobileLayout === "compact-row";
  const rowIconButtonClass = isSingleRow
    ? "h-12 w-12 shrink-0 flex-none rounded-lg max-[380px]:h-9 max-[380px]:w-9"
    : "min-w-0 basis-0 flex-[1]";
  const mobileOnlyClass =
    compactOnTablet && isTablet
      ? ""
      : mobileBreakpoint === "xl"
      ? "xl:hidden"
      : mobileBreakpoint === "lg"
        ? "lg:hidden"
        : "md:hidden";

  useEffect(() => {
    if (!menuOpen) setMenuGroup(null);
  }, [menuOpen]);

  const secondLevelActions = secondaryActions.slice(0, 4);
  const thirdLevelActions = secondaryActions.slice(4);

  function renderSecondaryAction(action: (typeof secondaryActions)[number]) {
    const Icon = action.icon;
    return (
      <button
        type="button"
        key={action.id}
        onClick={action.onClick}
        disabled={action.disabled}
        title={action.title ?? action.label}
        className={cn(
          "inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
          action.tone === "opponent"
            ? "border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200"
            : "border-border bg-background text-foreground hover:bg-muted",
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        <span>{action.label}</span>
      </button>
    );
  }

  function renderTrailingAction(action: MobileBoardTrailingAction) {
    const TrailingIcon = action.icon;
    const compactTrailingClass =
      isCompactRow && action.showLabelOnDark
        ? "min-w-0 basis-0 flex-[2_1_0%]"
        : rowIconButtonClass;
    return (
      <button
        type="button"
        onClick={action.onClick}
        disabled={action.disabled}
        data-action-id={action.id}
        aria-busy={action.busy}
        aria-label={action.label}
        title={action.title ?? action.label}
        className={cn(
          "inline-flex h-12 items-center justify-center rounded-xl border px-1 text-[11px] font-bold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
          isSingleRow ? compactTrailingClass : "shrink-0",
          action.showLabelOnDark &&
            cn(
              "dark:gap-1 dark:px-2",
              !isCompactRow && "dark:basis-0 dark:flex-[1.35]",
            ),
          primaryFirst && "order-4",
          action.tone === "opponent"
            ? "border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200 dark:disabled:border-amber-400 dark:disabled:bg-amber-300 dark:disabled:text-amber-950 dark:disabled:opacity-100"
            : action.tone === "analysis"
              ? "border-premium-tl bg-premium-tl text-white hover:bg-premium-dl"
              : "border-border bg-background text-foreground hover:bg-muted",
        )}
      >
        {action.iconNode ?? (
          <TrailingIcon
            className={cn(
              "h-5 w-5",
              action.busy && "animate-spin",
              action.showLabelOnDark && "dark:h-4 dark:w-4",
            )}
            aria-hidden="true"
          />
        )}
        {!isSingleRow && (
          <span className="min-w-0 truncate">{action.label}</span>
        )}
        {isSingleRow && action.showLabelOnDark && (
          <span className="hidden min-w-0 truncate dark:block">
            {action.shortLabel ?? action.label}
          </span>
        )}
      </button>
    );
  }

  const visibleTrailingActions = trailing
    ? [trailing, ...trailingActions]
    : trailingActions;

  function selectAction(action: MobileBoardAction): void {
    if (action.disabled) return;
    setMenuOpen(false);
    action.onSelect();
  }

  return (
    <>
      <div
        data-workspace-dock-protected=""
        className={cn(
          "z-30 border-t border-border bg-card/95 px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_rgb(15_23_42_/_0.12)] backdrop-blur",
          isCompactRow && "px-2 max-[360px]:px-1",
          sticky ? "sticky bottom-0" : "relative",
          mobileOnlyClass,
        )}
      >
        <div className="mx-auto flex max-w-xl flex-col gap-2">
          {indicator}
          {secondLevelActions.length > 0 && (
            <div className="flex items-center gap-2">
              {secondLevelActions.map(renderSecondaryAction)}
            </div>
          )}
          {thirdLevelActions.length > 0 && (
            <div
              className="flex items-center gap-2"
              aria-label="Additional board actions"
            >
              {thirdLevelActions.map(renderSecondaryAction)}
            </div>
          )}
          <div
            className={cn(
              "flex items-center",
              hint && "hint-actions",
              isCompactRow
                ? "gap-1.5 max-[360px]:gap-1"
                : "gap-2 max-[360px]:gap-1",
              isSingleRow && "min-w-0 overflow-hidden",
              isCompactRow && "max-[380px]:[&_[data-action-id=hint]]:!h-9 max-[380px]:[&_[data-action-id=hint]]:!w-9",
            )}
          >
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className={cn(
                "inline-flex h-12 items-center justify-center rounded-xl border border-border bg-background text-[11px] font-bold text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isSingleRow
                  ? [rowIconButtonClass, "px-1"]
                  : "min-w-[5.25rem] shrink-0 flex-col gap-0.5 px-3 max-[360px]:min-w-16 max-[360px]:px-1",
              )}
              aria-label="Open board actions"
              title="Open board actions"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
              {!isSingleRow && <span>Menu</span>}
            </button>
            {(!isCompactRow || hintBeforeSecondary) && hint}
            {secondary && SecondaryIcon && (
              <button
                type="button"
                onClick={secondary.onClick}
                disabled={secondary.disabled}
                data-action-id={secondary.id}
                aria-label={secondary.label}
                title={secondary.title ?? secondary.label}
                className={cn(
                  "inline-flex h-12 items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-bold whitespace-nowrap shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
                  isSingleRow && "min-w-0 overflow-hidden",
                  !isSingleRow && "shrink-0",
                  isSingleRow && secondary.iconOnly
                    ? "h-12 w-12 shrink-0 flex-none rounded-lg px-0 max-[380px]:h-9 max-[380px]:w-9"
                    : isSingleRow && secondary.textOnly
                      ? "shrink-0 px-1.5"
                    : isSingleRow && !isCompactRow
                      ? "basis-0 flex-[2]"
                      : isCompactRow
                        ? "min-w-0 flex-[3_1_0%] px-1.5"
                        : undefined,
                  primaryFirst && "order-3",
                  secondary.iconOnly && "gap-0 px-1",
                  secondary.tone === "opponent"
                    ? "border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200"
                    : secondary.tone === "analysis"
                      ? "border-premium-tl bg-premium-tl text-white hover:bg-premium-dl"
                      : "border-border bg-background text-foreground hover:bg-muted",
                )}
              >
                {!secondary.textOnly && <SecondaryIcon
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />}
                {!secondary.iconOnly && (
                  <span className="min-w-0 truncate">
                    {secondary.shortLabel ?? secondary.label}
                  </span>
                )}
              </button>
            )}
            {isCompactRow && !hintBeforeSecondary && hint}
            <button
              type="button"
              onClick={primary.onClick}
              data-primary=""
              data-action-id={primary.id}
              aria-label={primary.label}
              disabled={primary.disabled || primary.busy}
              aria-busy={primary.busy}
              className={cn(
                "inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold text-primary-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 max-[360px]:gap-1 max-[360px]:px-2 max-[360px]:text-xs",
                primary.tone === "analysis"
                  ? "bg-sky-700 text-white hover:bg-sky-800"
                  : "bg-primary hover:bg-primary/90",
                isSingleRow && "overflow-hidden",
                isSingleRow && !isCompactRow && "basis-0 flex-[3]",
                isCompactRow && "min-w-0 flex-[3_1_0%] gap-1 px-2",
                primaryFirst && "order-2",
                primary.iconOnly && "gap-0 px-1",
              )}
            >
              {primary.busy ? (
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/40 border-t-primary-foreground"
                />
              ) : primary.hideIcon ? null : (
                <PrimaryIcon
                  className="h-5 w-5 max-[360px]:h-4 max-[360px]:w-4"
                  aria-hidden="true"
                />
              )}
              {!primary.iconOnly && (
                <span className="min-w-0 truncate whitespace-nowrap">
                  {primary.busy
                    ? (primary.busyLabel ?? "Working…")
                    : primary.label}
                </span>
              )}
            </button>
            {visibleTrailingActions.map((action) =>
              renderTrailingAction(action),
            )}
          </div>
        </div>
        {status && (
          <div
            className={cn(
              "mx-auto mt-1.5 max-w-xl text-center text-[11px] font-semibold text-muted-foreground",
              !sticky && "truncate",
            )}
          >
            {status}
          </div>
        )}
      </div>

      <MenuRoot
        open={menuOpen}
        onOpenChange={(open) => {
          setMenuOpen(open);
          if (!open) setMenuGroup(null);
        }}
      >
        <MenuContent
          {...(menuAsDrawer ? { standard: true } : { side: "bottom" as const })}
          className={cn(
            menuAsDrawer
              ? "gap-3 overflow-hidden px-4"
              : "max-h-[86dvh] overflow-y-auto rounded-t-3xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6",
            mobileOnlyClass,
          )}
        >
          <MenuHeader
            className={cn(
              "text-left",
              menuAsDrawer ? "shrink-0 px-0 pb-0" : "pr-10",
            )}
          >
            <MenuTitle
              className={cn(
                "flex items-center gap-2",
                !menuAsDrawer && "text-xl",
              )}
            >
              {menuLevel && (
                <button
                  type="button"
                  onClick={() => setMenuGroup(null)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Back to all board actions"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              {menuLevel?.label ?? "Board actions"}
            </MenuTitle>
            <MenuDescription>
              {menuLevel?.description ??
                "Keep the board in view. Choose an action, then return here when you are done."}
            </MenuDescription>
          </MenuHeader>

          <div
            className={
              menuAsDrawer
                ? "min-h-0 touch-pan-y overflow-y-auto overscroll-contain pb-[calc(12px+env(safe-area-inset-bottom))]"
                : "mt-5"
            }
            data-vaul-no-drag={menuAsDrawer ? "" : undefined}
          >
            {menuLevel ? (
              <div className="space-y-2">
                {menuLevel.actions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      type="button"
                      key={action.id}
                      data-action-id={action.id}
                      aria-busy={action.busy}
                      onClick={() => selectAction(action)}
                      disabled={action.disabled}
                      className={cn(
                        "flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-45",
                        action.destructive &&
                          "border-destructive/20 text-destructive hover:bg-destructive/5",
                      )}
                    >
                      <span
                        className={cn(
                          "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground",
                          action.destructive &&
                            "bg-destructive/10 text-destructive",
                        )}
                      >
                        <Icon className={cn("h-4 w-4", action.busy && "animate-spin")} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">
                          {action.label}
                        </span>
                        {action.description && (
                          <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                            {action.description}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {groups.map((group) => {
                  const Icon = group.icon;
                  return (
                    <button
                      type="button"
                      key={group.id}
                      onClick={() => setMenuGroup(group.id)}
                      className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">
                          {group.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                          {group.description}
                        </span>
                      </span>
                      <ChevronRight
                        className="h-5 w-5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl border border-border bg-muted/60 text-sm font-bold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Return to board
            </button>
          </div>
        </MenuContent>
      </MenuRoot>
    </>
  );
}
