import type { ReactNode } from "react";

/** A titled explanation for empty, missing, and error states. */
export function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex max-w-xl flex-col gap-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children && <div className="flex flex-col gap-4 text-muted">{children}</div>}
    </div>
  );
}
