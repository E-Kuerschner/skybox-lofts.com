import type { StatusTone } from "~/components/Callout";
import { cn } from "~/util/ui/utils";

export type TimelineEntry = {
  /** What happened, e.g. "Signed in". */
  title: string;
  /** When, and anything worth adding, e.g. "Thu, Oct 8 at 2:14 PM". */
  detail?: string;
  /** The dot's color. Defaults to neutral. */
  tone?: StatusTone;
  /** Fades something that's only background, e.g. an earlier visit. */
  faded?: boolean;
};

const dotClasses: Record<StatusTone, string> = {
  positive: "bg-positive-foreground",
  warning: "bg-warning-foreground",
  error: "bg-error-foreground",
  neutral: "bg-muted-foreground",
};

/** What happened to something over time, newest first, one dot per event. */
export function Timeline({
  entries,
  className,
}: {
  entries: TimelineEntry[];
  className?: string;
}) {
  return (
    <ol className={cn("flex flex-col gap-3 text-sm", className)}>
      {entries.map((entry, index) => (
        <li key={index} className="flex gap-3">
          <span
            aria-hidden
            className={cn(
              "mt-1.5 size-2.5 shrink-0 rounded-full",
              entry.faded ? "bg-border" : dotClasses[entry.tone ?? "neutral"],
            )}
          />
          <div className="flex min-w-0 flex-col">
            <span
              className={cn(
                entry.faded ? "text-muted-foreground" : "font-medium",
              )}
            >
              {entry.title}
            </span>
            {entry.detail && (
              <span className="text-[13px] text-muted-foreground">
                {entry.detail}
              </span>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
