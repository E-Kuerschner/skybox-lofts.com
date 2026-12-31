import { EyeIcon, InfoIcon, TicketIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Callout } from "~/components/Callout";
import { useStatusBanner } from "~/components/crud/ActionStatusBanner";
import { ConfirmActionDialog } from "~/components/crud/ConfirmActionDialog";
import { FilterChips } from "~/components/FilterChips";
import { ListHeading } from "~/components/ListHeading";
import { NoContent } from "~/components/NoContent";
import { ResponsiveOverlay } from "~/components/ResponsiveOverlay";
import { SearchInput } from "~/components/SearchInput";
import { Button } from "~/components/ui/button";
import { GUEST_CAN_SEE } from "~/guest/guestInvite";
import { formatShortDate } from "~/util/buildingDates";
import { fuzzyMatch } from "~/util/fuzzySearch";
import { canRevoke, guestName } from "./guestAccessCopy";
import { GuestDetail } from "./GuestDetail";
import { GuestList } from "./GuestList";
import { GuestTable } from "./GuestTable";
import { InviteGuestDialog } from "./InviteGuestDialog";
import { GUEST_ACTION_PATH, type Guest } from "./types";

type GuestFilter = "all" | "signedIn" | "waiting" | "past";

const GUEST_FILTERS: {
  value: GuestFilter;
  label: string;
  matches: (guest: Guest) => boolean;
}[] = [
  { value: "all", label: "All", matches: () => true },
  {
    value: "signedIn",
    label: "Signed in",
    matches: (guest) => guest.status === "signedIn",
  },
  {
    value: "waiting",
    label: "Waiting",
    matches: (guest) => guest.status === "waiting",
  },
  { value: "past", label: "Past", matches: (guest) => !canRevoke(guest) },
];

/** Inviting people who don't live here, and keeping track of their access. */
export function GuestsTab({ guests }: { guests: Guest[] }) {
  const { banner, showSuccess } = useStatusBanner();
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<GuestFilter>("all");
  const [detailGuest, setDetailGuest] = useState<Guest | null>(null);
  const [guestToRevoke, setGuestToRevoke] = useState<Guest | null>(null);
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [guestToInviteAgain, setGuestToInviteAgain] = useState<Guest | null>(
    null,
  );

  const openInvite = (previous: Guest | null) => {
    setDetailGuest(null);
    setGuestToInviteAgain(previous);
    setIsInviteOpen(true);
  };

  const visibleGuests = useMemo(() => {
    const matchesFilter = GUEST_FILTERS.find((f) => f.value === filter)!.matches;
    const query = searchQuery.trim();
    return guests.filter(
      (guest) =>
        matchesFilter(guest) &&
        (!query ||
          [guestName(guest), guest.email, guest.reason].some((text) =>
            fuzzyMatch(query, text),
          )),
    );
  }, [guests, filter, searchQuery]);

  return (
    <div className="flex flex-col gap-5">
      {banner}

      <ListHeading
        title="One-time guests"
        count={guests.length}
        description="People who don't live here but need to see the website once, like an attorney during a unit sale. Each invite works for one sign-in, and that visit lasts 7 days."
        action={
          <Button
            variant="secondary"
            onClick={() => openInvite(null)}
            className="h-11 md:row-span-2 md:h-10 md:self-end"
          >
            <TicketIcon />
            <span className="md:hidden">Invite</span>
            <span className="hidden md:inline">Invite a Guest</span>
          </Button>
        }
      />

      {/* On phones the invite dialog and guest details say it instead */}
      <div className="hidden md:block">
        <Callout tone="neutral" icon={InfoIcon} title="What guests can see">
          {GUEST_CAN_SEE.join(" and ")}, read-only. They can't see other
          residents or change anything.
        </Callout>
      </div>

      <VisitingNow
        guests={guests.filter((guest) => guest.status === "signedIn")}
      />

      {guests.length === 0 ? (
        <NoContent message="Nobody has been invited as a guest yet" />
      ) : (
        <>
          <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:gap-2">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Name, email or reason..."
              className="h-11 md:h-10 md:max-w-sm"
            />
            <FilterChips
              ariaLabel="Show guests"
              options={GUEST_FILTERS.map(({ value, label, matches }) => ({
                value,
                label,
                count: guests.filter(matches).length,
              }))}
              selectedValues={[filter]}
              // One chip at a time; tapping the selected chip goes back to All
              onToggle={(value) =>
                setFilter((current) => (current === value ? "all" : value))
              }
              scroll
              className="-mx-3 px-3 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
            />
          </div>

          {visibleGuests.length === 0 ? (
            <NoContent message="No guests found" />
          ) : (
            <>
              <div className="hidden md:block">
                <GuestTable
                  guests={visibleGuests}
                  onOpenDetails={setDetailGuest}
                  onRevoke={setGuestToRevoke}
                  onInviteAgain={openInvite}
                />
              </div>
              <div className="md:hidden">
                <GuestList
                  guests={visibleGuests}
                  onOpenDetails={setDetailGuest}
                />
              </div>
            </>
          )}
        </>
      )}

      <ResponsiveOverlay
        open={detailGuest !== null}
        onOpenChange={(open) => !open && setDetailGuest(null)}
        title={detailGuest ? guestName(detailGuest) : ""}
        hideHeader
        bare
      >
        {detailGuest && (
          <GuestDetail
            guest={detailGuest}
            onRevoke={(guest) => {
              setDetailGuest(null);
              setGuestToRevoke(guest);
            }}
            onInviteAgain={openInvite}
          />
        )}
      </ResponsiveOverlay>

      <InviteGuestDialog
        open={isInviteOpen}
        onOpenChange={setIsInviteOpen}
        previous={guestToInviteAgain}
        onSuccess={showSuccess}
      />

      {guestToRevoke && (
        <ConfirmActionDialog
          open
          onOpenChange={(open) => !open && setGuestToRevoke(null)}
          title="Revoke this guest's access?"
          intent="revoke"
          recordId={guestToRevoke.id}
          action={GUEST_ACTION_PATH}
          confirmLabel="Revoke access"
          pendingLabel="Revoking..."
          cancelLabel="Keep it"
          destructive
          onSuccess={showSuccess}
        >
          <p>
            <span className="font-medium text-foreground">
              {guestName(guestToRevoke)}
            </span>{" "}
            {guestToRevoke.status === "signedIn"
              ? "is signed in right now. They'll be signed out immediately and their invite link will stop working."
              : "hasn't signed in yet. The link in their email will stop working."}
          </p>
          <p className="mt-2">
            Their invite stays in the history, and you can invite them again
            later.
          </p>
        </ConfirmActionDialog>
      )}
    </div>
  );
}

/** Who can see the website at this moment. Shows nothing when nobody can. */
function VisitingNow({ guests }: { guests: Guest[] }) {
  if (guests.length === 0) return null;

  return (
    <Callout
      tone="positive"
      icon={EyeIcon}
      title={
        guests.length === 1
          ? "1 guest can see the website right now"
          : `${guests.length} guests can see the website right now`
      }
    >
      <ul>
        {guests.map((guest) => (
          <li key={guest.id}>
            {guestName(guest)} · access ends{" "}
            {formatShortDate(guest.accessEndsAt!)}
          </li>
        ))}
      </ul>
    </Callout>
  );
}
