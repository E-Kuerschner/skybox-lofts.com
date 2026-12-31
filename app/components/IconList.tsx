import type { LucideIcon } from "lucide-react";
import { cn } from "~/util/ui/utils";

/**
 * A short list of points, each with an icon in place of a bullet, e.g. how
 * something works inside a `Callout`. Fill it with `IconListItem`s.
 */
export function IconList({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul className={cn("flex flex-col gap-2.5 pt-2", className)} {...props} />
  );
}

export function IconListItem({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-2.5">
      <Icon
        aria-hidden
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
      />
      <span>{children}</span>
    </li>
  );
}
