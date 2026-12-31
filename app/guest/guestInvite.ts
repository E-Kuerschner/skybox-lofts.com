/** How long someone has to use an invite before it expires. */
const INVITE_LIFETIME_MONTHS = 6;

/** How long a guest can use the website once they've signed in. */
export const VISIT_LENGTH_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;
export const VISIT_LENGTH_MS = VISIT_LENGTH_DAYS * DAY_MS;

/** What every guest can see. The same for everyone for now. */
export const GUEST_CAN_SEE = ["Documents", "Board Members"] as const;

/**
 * Where an invite stands:
 *
 * - waiting: sent, and the guest hasn't signed in yet.
 * - signedIn: the guest can see the website right now.
 * - used: they signed in, and the visit is over.
 * - expired: nobody signed in while the invite was good.
 * - revoked: an admin turned it off.
 */
export type GuestInviteStatus =
  | "waiting"
  | "signedIn"
  | "used"
  | "expired"
  | "revoked";

type InviteDates = {
  expiresAt: Date;
  signedInAt: Date | null;
  accessEndsAt: Date | null;
  revokedAt: Date | null;
};

export function inviteStatus(
  invite: InviteDates,
  now = new Date(),
): GuestInviteStatus {
  if (invite.revokedAt) return "revoked";
  if (invite.signedInAt) {
    return invite.accessEndsAt && invite.accessEndsAt > now
      ? "signedIn"
      : "used";
  }
  return invite.expiresAt > now ? "waiting" : "expired";
}

/** Whether the invite still lets someone in, or could. */
export function isOpen(status: GuestInviteStatus): boolean {
  return status === "waiting" || status === "signedIn";
}

/** When an invite sent at `from` stops working if nobody uses it. */
export function inviteExpiry(from: Date): Date {
  const expiry = new Date(from);
  const day = expiry.getUTCDate();
  expiry.setUTCMonth(expiry.getUTCMonth() + INVITE_LIFETIME_MONTHS);
  // Aug 31 plus six months would spill over into March; stay in February
  if (expiry.getUTCDate() !== day) expiry.setUTCDate(0);
  return expiry;
}

/** Whole days until `end`, counting a part day as one. */
export function daysLeft(end: Date, now = new Date()): number {
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY_MS));
}
