import {
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  FileTextIcon,
  LockOpenIcon,
} from "lucide-react";
import { ActionButton } from "~/components/ActionButton";
import { Chip } from "~/components/Chip";
import { ContactButton } from "~/components/ContactButton";
import { InfoList, InfoRow } from "~/components/InfoList";
import {
  OverlayCloseButton,
  OverlayFooter,
} from "~/components/ResponsiveOverlay";
import { Timeline } from "~/components/Timeline";
import { GUEST_CAN_SEE } from "~/guest/guestInvite";
import { formatDateTime } from "~/util/buildingDates";
import { contactHref } from "~/util/contactLinks";
import {
  canRevoke,
  describeAccess,
  guestHistory,
  guestName,
} from "./guestAccessCopy";
import type { Guest } from "./types";

const statusIcons = {
  signedIn: { icon: EyeIcon, tone: "positive" },
  waiting: { icon: ClockIcon, tone: "warning" },
  used: { icon: EyeOffIcon, tone: "neutral" },
  revoked: { icon: EyeOffIcon, tone: "neutral" },
  expired: { icon: EyeOffIcon, tone: "neutral" },
} as const;

/**
 * Everything about one guest: whether they can see the website, why they were
 * invited, and what happened so far.
 *
 * Meant for a `ResponsiveOverlay` with `hideHeader` and `bare` - it draws its
 * own top and footer.
 */
export function GuestDetail({
  guest,
  onRevoke,
  onInviteAgain,
}: {
  guest: Guest;
  onRevoke: (guest: Guest) => void;
  onInviteAgain: (guest: Guest) => void;
}) {
  const access = describeAccess(guest);

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex items-start justify-between gap-4 px-5 pt-5 md:px-6 md:pt-6">
          <div className="flex min-w-0 flex-col items-start gap-2">
            <h2 className="text-2xl font-semibold leading-tight">
              {guestName(guest)}
            </h2>
            <Chip variant="neutral">One-time guest</Chip>
          </div>
          <OverlayCloseButton className="shrink-0" />
        </div>

        <div className="flex flex-col gap-5 px-5 pt-5 pb-6 md:px-6">
          <InfoList>
            <InfoRow
              {...statusIcons[guest.status]}
              label="Website access"
              value={access.label}
              detail={
                guest.status === "signedIn" && guest.accessEndsAt
                  ? `Their access ends ${formatDateTime(guest.accessEndsAt)}`
                  : access.detail
              }
            />
            <InfoRow
              leading={
                <ContactButton
                  kind="email"
                  value={guest.email}
                  name={guestName(guest)}
                  shape="square"
                />
              }
              label="Email"
              value={guest.email}
              href={contactHref("email", guest.email)}
            />
            <InfoRow
              icon={FileTextIcon}
              label="Why they need access"
              value={<span className="whitespace-normal">{guest.reason}</span>}
            />
            <InfoRow
              icon={LockOpenIcon}
              label="Can see (read-only)"
              value={
                <span className="flex flex-wrap gap-1.5 pt-1">
                  {GUEST_CAN_SEE.map((page) => (
                    <Chip key={page} variant="neutral">
                      {page}
                    </Chip>
                  ))}
                </span>
              }
            />
          </InfoList>

          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">History</h3>
            <Timeline entries={guestHistory(guest)} />
          </div>
        </div>
      </div>

      <OverlayFooter className="justify-between">
        {canRevoke(guest) ? (
          <>
            <p className="text-[13px] text-muted-foreground">
              {guest.status === "signedIn"
                ? "Revoking signs them out right away."
                : "Revoking turns off the link in their email."}
            </p>
            <ActionButton
              type="button"
              variant="ghost"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => onRevoke(guest)}
            >
              Revoke access
            </ActionButton>
          </>
        ) : (
          <>
            <p className="text-[13px] text-muted-foreground">
              A new invite gives them another visit.
            </p>
            <ActionButton type="button" onClick={() => onInviteAgain(guest)}>
              Invite again
            </ActionButton>
          </>
        )}
      </OverlayFooter>
    </>
  );
}
