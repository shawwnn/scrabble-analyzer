import type { ReactNode } from "react";
import { useIsTablet } from "@/hooks/use-tablet";

export default function TabletReferenceDetails({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const isTablet = useIsTablet();
  if (!isTablet) return <>{children}</>;
  return (
    <details className="min-w-0 rounded-2xl border border-border bg-card p-3">
      <summary className="cursor-pointer text-sm font-bold">{title}</summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}
