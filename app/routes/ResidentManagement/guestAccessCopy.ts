import type { StatusTone } from "~/components/Callout";
import type { TimelineEntry } from "~/components/Timeline";
import { isOpen } from "~/guest/guestInvite";
import { formatDateTime, formatShortDate } from "~/util/buildingDates";
import type { Guest, GuestInviteSummary } from "./types";

export function guestName(guest: GuestInviteSummary): string {
  return `${guest.firstName} ${guest.lastName}`;
}

export function canRevoke(guest: Guest): boolean {
  return isOpen(guest.status);
}

const adminName = (name: string | null) => name ?? "a former admin";

/** "5 days left" */
function timeLeft(invite: GuestInviteSummary): string {
  const days = invite.daysLeft ?? 0;
  return `${days} ${days === 1 ? "day" : "days"} left`;
}

/** Where a guest's access stands, in words. */
export function describeAccess(invite: GuestInviteSummary): {
  tone: StatusTone;
  label: string;
  /** For phones, where there's little room. */
  shortLabel: string;
  detail: string;
} {
  switch (invite.status) {
    case "signedIn":
      return {
        tone: "positive",
        label: `Signed in · ${timeLeft(invite)}`,
        shortLabel: timeLeft(invite),
        detail: `Access ends ${formatShortDate(invite.accessEndsAt!)}`,
      };
    case "waiting":
      return {
        tone: "warning",
        label: "Hasn't signed in yet",
        shortLabel: "Not signed in",
        detail: `Invite good until ${formatShortDate(invite.expiresAt)}`,
      };
    case "used":
      return {
        tone: "neutral",
        label: "Visit used",
        shortLabel: "Visit used",
        detail: `Signed in ${formatShortDate(invite.signedInAt!)} · ended ${formatShortDate(invite.accessEndsAt!)}`,
      };
    case "revoked":
      return {
        tone: "neutral",
        label: "Revoked",
        shortLabel: "Revoked",
        detail: `By ${adminName(invite.revokedByName)} on ${formatShortDate(invite.revokedAt!)}`,
      };
    case "expired":
      return {
        tone: "neutral",
        label: "Invite expired",
        shortLabel: "Expired",
        detail: `Never signed in · expired ${formatShortDate(invite.expiresAt)}`,
      };
  }
}

/** Everything that happened with a guest, newest first. */
export function guestHistory(guest: Guest): TimelineEntry[] {
  const entries: TimelineEntry[] = [];

  if (guest.revokedAt) {
    entries.push({
      title: `Revoked by ${adminName(guest.revokedByName)}`,
      detail: formatDateTime(guest.revokedAt),
    });
  } else if (guest.status === "used" && guest.accessEndsAt) {
    entries.push({
      title: "Visit ended",
      detail: formatDateTime(guest.accessEndsAt),
    });
  } else if (guest.status === "expired") {
    entries.push({
      title: "Invite expired",
      detail: formatDateTime(guest.expiresAt),
    });
  }
  if (guest.signedInAt) {
    entries.push({
      title: "Signed in",
      detail: `${formatDateTime(guest.signedInAt)} · this used up the invite`,
      tone: "positive",
    });
  }
  entries.push({
    title: `Invited by ${adminName(guest.invitedByName)}`,
    detail: formatDateTime(guest.createdAt),
  });

  for (const invite of guest.earlier) {
    const { label, detail } = describeAccess(invite);
    entries.push({
      title: `Earlier invite · ${label.toLowerCase()}`,
      detail: `Invited ${formatShortDate(invite.createdAt)} · ${detail.charAt(0).toLowerCase()}${detail.slice(1)}`,
      faded: true,
    });
  }

  return entries;
}
