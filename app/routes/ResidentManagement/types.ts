import type { Route } from "./+types/index";
import type { GuestInviteStatus } from "~/guest/guestInvite";

/** One resident as the management page's loader returns them. */
export type Resident = Route.ComponentProps["loaderData"]["users"][number];

/**
 * Why this resident can't be removed, or null when they can. Mirrors the
 * server, which refuses to remove admins and board members.
 */
export function whyNotRemovable(resident: Resident): string | null {
  if (resident.role === "admin") {
    return "Admins can't be removed. Change their role first.";
  }
  if (resident.isBoardMember) {
    return "To remove this resident, first take them off the board.";
  }
  return null;
}

/** One invite sent to a one-time guest, as the management page shows it. */
export type GuestInviteSummary = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  /** Why they need access, as the admin put it. */
  reason: string;
  status: GuestInviteStatus;
  createdAt: Date;
  expiresAt: Date;
  signedInAt: Date | null;
  accessEndsAt: Date | null;
  revokedAt: Date | null;
  /** Null when that admin has since been removed. */
  invitedByName: string | null;
  revokedByName: string | null;
  /** Days until their visit ends; null if they never signed in. */
  daysLeft: number | null;
};

/** A one-time guest: their latest invite, plus any from before it. */
export type Guest = GuestInviteSummary & { earlier: GuestInviteSummary[] };

/** The route that invites and revokes guests. */
export const GUEST_ACTION_PATH = "/resident/management/guests";
