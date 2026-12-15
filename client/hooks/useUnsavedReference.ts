import { useEffect } from "react";

export function useUnsavedReference(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const warnLink = (event: MouseEvent) => {
      const link = (event.target as Element).closest("a[href]");
      if (!link || link.getAttribute("href") === window.location.pathname) return;
      if (!window.confirm("Discard unsaved reference changes?")) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", warnLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", warnLink, true);
    };
  }, [dirty]);
}
