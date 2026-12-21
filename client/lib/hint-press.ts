export const CHECK_HOLD_MS = 2000;

export function hintPress(tap: () => void, check: () => void, onHolding?: (active: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start = 0;
  function cancel() {
    if (timer === undefined) return;
    clearTimeout(timer);
    onHolding?.(false);
    timer = undefined;
  }
  return {
    begin() {
      cancel();
      start = Date.now();
      onHolding?.(true);
      timer = setTimeout(() => {
        cancel();
        check();
      }, CHECK_HOLD_MS);
    },
    release() {
      const quick = timer !== undefined && Date.now() - start < 350;
      cancel();
      if (quick) tap();
    },
    cancel,
  };
}
