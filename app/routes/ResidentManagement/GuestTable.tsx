import { RotateCwIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Chip } from "~/components/Chip";
import {
  SortableTableHead,
  type SortState,
} from "~/components/SortableTableHead";
import { Button } from "~/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import type { GuestInviteStatus } from "~/guest/guestInvite";
import { formatShortDate } from "~/util/buildingDates";
import { canRevoke, describeAccess, guestName } from "./guestAccessCopy";
import { GuestAccessStatus } from "./GuestAccessStatus";
import type { Guest } from "./types";

type SortKey = "name" | "invited" | "access";

/** Whoever has or could have access comes before those whose invite is over. */
const STATUS_ORDER: GuestInviteStatus[] = [
  "signedIn",
  "waiting",
  "used",
  "revoked",
  "expired",
];

const comparators: Record<SortKey, (a: Guest, b: Guest) => number> = {
  name: (a, b) => guestName(a).localeCompare(guestName(b)),
  invited: (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  access: (a, b) =>
    STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status),
};

const headClass =
  "text-xs font-medium uppercase tracking-wide text-muted-foreground";

function ordinal(value: number): string {
  const suffixes: Partial<Record<Intl.LDMLPluralRule, string>> = {
    one: "st",
    two: "nd",
    few: "rd",
  };
  const rule = new Intl.PluralRules("en-US", { type: "ordinal" }).select(value);
  return `${value}${suffixes[rule] ?? "th"}`;
}

/**
 * The one-time guests as a table, for larger screens. Clicking a row opens
 * their details; the button at the end revokes or invites again.
 */
export function GuestTable({
  guests,
  onOpenDetails,
  onRevoke,
  onInviteAgain,
}: {
  guests: Guest[];
  onOpenDetails: (guest: Guest) => void;
  onRevoke: (guest: Guest) => void;
  onInviteAgain: (guest: Guest) => void;
}) {
  const [sort, setSort] = useState<SortState<SortKey>>({
    key: "invited",
    direction: "descending",
  });

  const sortedGuests = useMemo(() => {
    const direction = sort.direction === "ascending" ? 1 : -1;
    return [...guests].sort(
      (a, b) => direction * comparators[sort.key](a, b),
    );
  }, [guests, sort]);

  const sortProps = { sort, onSortChange: setSort };

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <Table className="min-w-[760px]">
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            <SortableTableHead
              sortKey="name"
              className={`px-5 ${headClass}`}
              {...sortProps}
            >
              Guest
            </SortableTableHead>
            <TableHead className={`px-4 ${headClass}`}>
              Why they need access
            </TableHead>
            <SortableTableHead
              sortKey="invited"
              firstDirection="descending"
              className={`px-4 ${headClass}`}
              {...sortProps}
            >
              Invited
            </SortableTableHead>
            <SortableTableHead
              sortKey="access"
              className={`px-4 ${headClass}`}
              {...sortProps}
            >
              Website access
            </SortableTableHead>
            <TableHead className="px-5">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedGuests.map((guest) => (
            <TableRow
              key={guest.id}
              onClick={() => onOpenDetails(guest)}
              className="cursor-pointer"
            >
              <TableCell className="px-5 py-3.5">
                {/* The row is clickable with a mouse; this button is the
                    keyboard and screen reader way in. */}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpenDetails(guest);
                  }}
                  className="cursor-pointer text-left font-medium text-foreground hover:underline"
                >
                  {guestName(guest)}
                </button>
                <div className="text-[13px] text-muted-foreground">
                  {guest.email}
                </div>
              </TableCell>
              <TableCell className="min-w-40 px-4 py-3.5 whitespace-normal text-foreground/80">
                {guest.reason}
              </TableCell>
              <TableCell className="px-4 py-3.5">
                <div className="flex items-center gap-2">
                  {formatShortDate(guest.createdAt)}
                  {guest.earlier.length > 0 && (
                    <Chip variant="neutral">
                      {ordinal(guest.earlier.length + 1)} invite
                    </Chip>
                  )}
                </div>
                <div className="text-[13px] text-muted-foreground">
                  by {guest.invitedByName ?? "a former admin"}
                </div>
              </TableCell>
              <TableCell className="px-4 py-3.5">
                <GuestAccessStatus guest={guest} />
                <div className="text-[13px] text-muted-foreground">
                  {describeAccess(guest).detail}
                </div>
              </TableCell>
              <TableCell
                className="px-5 py-2.5 text-right"
                onClick={(event) => event.stopPropagation()}
              >
                {canRevoke(guest) ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`Revoke access for ${guestName(guest)}`}
                    onClick={() => onRevoke(guest)}
                  >
                    Revoke
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Invite ${guestName(guest)} again`}
                    onClick={() => onInviteAgain(guest)}
                  >
                    <RotateCwIcon />
                    Invite again
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
