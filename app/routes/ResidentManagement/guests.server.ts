import { desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { CRUD_RECORD_ID_FIELD } from "~/components/crud/CrudFormDialog";
import { guestInviteEmail } from "~/email/guestInviteEmail";
import { sendEmail } from "~/email/sendEmail.server";
import { createToken, hashToken } from "~/guest/guestAccess.server";
import {
  daysLeft,
  inviteExpiry,
  inviteStatus,
  isOpen,
} from "~/guest/guestInvite";
import { createActivityLogData } from "~/util/activityLogger.server";
import { formatFullDate } from "~/util/buildingDates";
import { actionError, actionSuccess } from "~/util/crud/actionResult";
import type { AdminActionArgs } from "~/util/crud/adminAction.server";
import type { getDatabase } from "~/util/database.server";
import * as schema from "../../../database/schema";
import type { Guest, GuestInviteSummary } from "./types";

type Database = ReturnType<typeof getDatabase>;

/**
 * Everyone who was ever invited as a one-time guest, one entry per email, with
 * their latest invite up front and the ones before it as history.
 */
export async function fetchGuests(db: Database): Promise<Guest[]> {
  const inviter = alias(schema.users, "inviter");
  const revoker = alias(schema.users, "revoker");

  // Column by column, so the token hashes stay on the server
  const rows = await db
    .select({
      id: schema.guestInvites.id,
      firstName: schema.guestInvites.firstName,
      lastName: schema.guestInvites.lastName,
      email: schema.guestInvites.email,
      reason: schema.guestInvites.reason,
      createdAt: schema.guestInvites.createdAt,
      expiresAt: schema.guestInvites.expiresAt,
      signedInAt: schema.guestInvites.signedInAt,
      accessEndsAt: schema.guestInvites.accessEndsAt,
      revokedAt: schema.guestInvites.revokedAt,
      invitedByName: inviter.name,
      revokedByName: revoker.name,
    })
    .from(schema.guestInvites)
    .leftJoin(inviter, eq(schema.guestInvites.invitedBy, inviter.id))
    .leftJoin(revoker, eq(schema.guestInvites.revokedBy, revoker.id))
    .orderBy(desc(schema.guestInvites.createdAt), desc(schema.guestInvites.id))
    .all();

  const now = new Date();
  const byEmail = new Map<string, GuestInviteSummary[]>();
  for (const row of rows) {
    const invite = {
      ...row,
      status: inviteStatus(row, now),
      daysLeft: row.accessEndsAt ? daysLeft(row.accessEndsAt, now) : null,
    };
    const invites = byEmail.get(row.email);
    if (invites) invites.push(invite);
    else byEmail.set(row.email, [invite]);
  }

  return [...byEmail.values()].map(([latest, ...earlier]) => ({
    ...latest,
    earlier,
  }));
}

function textField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

/** Invites someone as a one-time guest and emails them their link. */
export async function inviteGuest({
  formData,
  db,
  session,
  context,
}: AdminActionArgs) {
  const firstName = textField(formData, "firstName");
  const lastName = textField(formData, "lastName");
  const email = textField(formData, "email").toLowerCase();
  const reason = textField(formData, "reason");

  if (!firstName || !lastName || !email || !reason) {
    return actionError(
      "Please fill in their name, their email address and why they need access.",
    );
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return actionError("That email address doesn't look right.");
  }

  const resident = await db
    .select({ name: schema.users.name })
    .from(schema.users)
    .where(eq(sql`lower(${schema.users.email})`, email))
    .get();
  if (resident) {
    return actionError(
      `${resident.name} is already registered as a resident with this email, so they can sign in as usual.`,
    );
  }

  const earlierInvites = await db
    .select()
    .from(schema.guestInvites)
    .where(eq(schema.guestInvites.email, email))
    .all();
  if (earlierInvites.some((invite) => isOpen(inviteStatus(invite)))) {
    return actionError(
      "This person already has an invite that works. To send a new one, revoke that one first.",
    );
  }

  const now = new Date();
  const token = createToken();
  const expiresAt = inviteExpiry(now);
  const invite = await db
    .insert(schema.guestInvites)
    .values({
      firstName,
      lastName,
      email,
      reason,
      tokenHash: await hashToken(token),
      invitedBy: session.user.id,
      createdAt: now,
      expiresAt,
    })
    .returning({ id: schema.guestInvites.id })
    .get();

  const { env } = context.cloudflare;
  try {
    await sendEmail(
      env,
      email,
      "You've been given one-time access to Skybox Lofts",
      guestInviteEmail({
        firstName,
        inviterName: session.user.name,
        signInUrl: `${env.BETTER_AUTH_URL}/guest/accept?token=${token}`,
        expiresOn: formatFullDate(expiresAt),
      }),
      { replyTo: session.user.email },
    );
  } catch (error) {
    console.error("Guest invite email failed:", error);
    // The link only exists in that email, so without it the invite is useless
    await db
      .delete(schema.guestInvites)
      .where(eq(schema.guestInvites.id, invite.id));
    return actionError(
      "We couldn't send the email, so they haven't been invited. Please check the address and try again.",
    );
  }

  await db.insert(schema.activityLogs).values(
    createActivityLogData(
      session.user.id,
      "invited",
      "guest",
      String(invite.id),
      { guestName: `${firstName} ${lastName}`, reason },
    ),
  );

  return actionSuccess(`Invite sent to ${firstName} ${lastName}.`);
}

/** Turns an invite off, which also signs the guest out if they're visiting. */
export async function revokeGuest({ formData, db, session }: AdminActionArgs) {
  const invite = await db
    .select()
    .from(schema.guestInvites)
    .where(
      eq(schema.guestInvites.id, Number(formData.get(CRUD_RECORD_ID_FIELD))),
    )
    .get();

  if (!invite) {
    return actionError(
      "We couldn't find that invite. Please refresh and try again.",
    );
  }

  const name = `${invite.firstName} ${invite.lastName}`;
  if (!isOpen(inviteStatus(invite))) {
    return actionError(`${name}'s access has already ended.`);
  }

  await revokeInvite(invite, session.user.id, db);
  return actionSuccess(`${name} no longer has access.`);
}

/** For when a guest becomes a resident: their guest access is no longer needed. */
export async function revokeOpenInvitesFor(
  email: string,
  adminId: string,
  db: Database,
) {
  const invites = await db
    .select()
    .from(schema.guestInvites)
    .where(eq(schema.guestInvites.email, email.trim().toLowerCase()))
    .all();

  for (const invite of invites) {
    if (isOpen(inviteStatus(invite))) await revokeInvite(invite, adminId, db);
  }
}

async function revokeInvite(
  invite: typeof schema.guestInvites.$inferSelect,
  adminId: string,
  db: Database,
) {
  await db
    .update(schema.guestInvites)
    .set({ revokedAt: new Date(), revokedBy: adminId })
    .where(eq(schema.guestInvites.id, invite.id));

  await db.insert(schema.activityLogs).values(
    createActivityLogData(adminId, "revoked", "guest", String(invite.id), {
      guestName: `${invite.firstName} ${invite.lastName}`,
      reason: invite.reason,
    }),
  );
}
