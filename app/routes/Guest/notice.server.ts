import { findInviter, type GuestInvite } from "~/guest/guestAccess.server";
import type { getDatabase } from "~/util/database.server";
import type { GuestNoticeData } from "./GuestNotice";

/**
 * What `GuestNotice` needs, and nothing more: the reason an admin gave for the
 * invite must never reach the guest.
 */
export async function toNotice(
  invite: GuestInvite,
  status: GuestNoticeData["status"],
  db: ReturnType<typeof getDatabase>,
): Promise<GuestNoticeData> {
  return {
    status,
    expiresAt: invite.expiresAt,
    signedInAt: invite.signedInAt,
    accessEndsAt: invite.accessEndsAt,
    inviter: await findInviter(invite, db),
  };
}
