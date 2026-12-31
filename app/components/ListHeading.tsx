/**
 * The top of a list page: what the list is, how many there are, a line of
 * help, and the button that adds to it.
 *
 * On phones the button sits beside the heading with the help text below both;
 * on larger screens the text stacks up on the left.
 */
export function ListHeading({
  title,
  count,
  description,
  action,
}: {
  title: React.ReactNode;
  count?: number;
  description?: React.ReactNode;
  /** Give it `md:row-span-2 md:self-end` to line up with the help text. */
  action?: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1">
      <h2 className="text-xl font-semibold">
        {title}
        {count !== undefined && (
          <span className="font-normal text-muted-foreground"> · {count}</span>
        )}
      </h2>
      {action}
      {/* Pinned to the first column, or without an action it moves up into the
          empty spot beside the heading. */}
      {description && (
        <p className="col-span-2 max-w-2xl text-sm text-balance text-muted-foreground md:col-[1]">
          {description}
        </p>
      )}
    </div>
  );
}
