export function hintPress(tap: () => void, check: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start = 0;
  function cancel() {
    clearTimeout(timer);
    timer = undefined;
  }
  return {
    begin() {
      cancel();
      start = Date.now();
      timer = setTimeout(() => {
        cancel();
        check();
      }, 2000);
    },
    release() {
      const quick = timer !== undefined && Date.now() - start < 350;
      cancel();
      if (quick) tap();
    },
    cancel,
  };
}
