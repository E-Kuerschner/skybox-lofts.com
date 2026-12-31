import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { TableHead } from "~/components/ui/table";
import { cn } from "~/util/ui/utils";

export type SortState<Key extends string> = {
  key: Key;
  direction: "ascending" | "descending";
};

/**
 * A `TableHead` that sorts the table by its column when pressed, and flips the
 * direction when pressed again. The caller keeps the `SortState` and does the
 * sorting.
 */
export function SortableTableHead<Key extends string>({
  sortKey,
  sort,
  onSortChange,
  firstDirection = "ascending",
  className,
  children,
  ...props
}: React.ComponentProps<typeof TableHead> & {
  sortKey: Key;
  sort: SortState<Key>;
  onSortChange: (sort: SortState<Key>) => void;
  /** Where the first press starts; dates usually read best newest first. */
  firstDirection?: SortState<Key>["direction"];
}) {
  const isSorted = sort.key === sortKey;
  const Icon = !isSorted
    ? ChevronsUpDownIcon
    : sort.direction === "ascending"
      ? ArrowUpIcon
      : ArrowDownIcon;

  const handleClick = () => {
    if (!isSorted) {
      onSortChange({ key: sortKey, direction: firstDirection });
      return;
    }
    onSortChange({
      key: sortKey,
      direction: sort.direction === "ascending" ? "descending" : "ascending",
    });
  };

  return (
    <TableHead
      aria-sort={isSorted ? sort.direction : "none"}
      className={className}
      {...props}
    >
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1.5 rounded-sm uppercase outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
          isSorted && "font-semibold text-foreground",
        )}
      >
        {children}
        <Icon
          aria-hidden
          className={cn("size-3.5", !isSorted && "opacity-50")}
        />
      </button>
    </TableHead>
  );
}
