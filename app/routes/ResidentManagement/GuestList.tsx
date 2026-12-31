import { ChevronRightIcon } from "lucide-react";
import { guestName } from "./guestAccessCopy";
import { GuestAccessStatus } from "./GuestAccessStatus";
import type { Guest } from "./types";

/**
 * The one-time guests as a list, for phones. Tapping a row opens the details,
 * where Revoke and Invite again live.
 */
export function GuestList({
  guests,
  onOpenDetails,
}: {
  guests: Guest[];
  onOpenDetails: (guest: Guest) => void;
}) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
      {guests.map((guest) => (
        <li key={guest.id}>
          <button
            type="button"
            onClick={() => onOpenDetails(guest)}
            aria-label={`See details for ${guestName(guest)}`}
            className="flex w-full cursor-pointer items-center gap-3 py-3.5 pr-3 pl-4 text-left active:bg-muted/50"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center justify-between gap-2">
                <span className="truncate font-medium">{guestName(guest)}</span>
                <GuestAccessStatus guest={guest} short className="text-xs" />
              </span>
              <span className="text-[13px] text-foreground/80">
                {guest.reason}
              </span>
              <span className="truncate text-[13px] text-muted-foreground">
                {guest.email}
              </span>
            </span>
            <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </li>
      ))}
    </ul>
  );
}
