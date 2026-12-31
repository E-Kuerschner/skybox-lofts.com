import { and, eq, gt, isNull } from "drizzle-orm";
import { createCookie, type AppLoadContext } from "react-router";
import { getAuth } from "~/auth";
import { createActivityLogData } from "~/util/activityLogger.server";
import { getDatabase } from "~/util/database.server";
import * as schema from "../../database/schema";
import {
  inviteStatus,
  VISIT_LENGTH_MS,
  type GuestInviteStatus,
} from "./guestInvite";

type Database = ReturnType<typeof getDatabase>;
export type GuestInvite = typeof schema.guestInvites.$inferSelect;

/**
 * What a signed-in guest's browser holds. It is unrelated to residents'
 * sessions, so it opens nothing outside the guest pages.
 *
 * It only says which invite this is. Whether that invite still lets them in is
 * checked in the database on every request, so revoking works right away.
 */
const guestCookie = createCookie("guest-session", {
  httpOnly: true,
  secure: !import.meta.env.DEV,
  sameSite: "lax",
  path: "/",
  maxAge: VISIT_LENGTH_MS / 1000,
});

/** A random code nobody could guess, safe to put in a link. */
export function createToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** The invite an emailed link belongs to, whatever state it's in. */
export async function findInviteByToken(
  token: string | null,
  db: Database,
): Promise<GuestInvite | null> {
  if (!token) return null;
  const invite = await db
    .select()
    .from(schema.guestInvites)
    .where(eq(schema.guestInvites.tokenHash, await hashToken(token)))
    .get();
  return invite ?? null;
}

/**
 * The invite this browser signed in with and where it stands now, or null if
 * it never did. A result doesn't mean they may come in: check for "signedIn",
 * or use `isGuest`.
 */
export async function getGuestVisit(
  request: Request,
  context: AppLoadContext,
): Promise<{ invite: GuestInvite; status: GuestInviteStatus } | null> {
  const sessionToken = await guestCookie.parse(request.headers.get("Cookie"));
  if (typeof sessionToken !== "string" || !sessionToken) return null;

  const invite = await getDatabase(context)
    .select()
    .from(schema.guestInvites)
    .where(
      eq(schema.guestInvites.sessionTokenHash, await hashToken(sessionToken)),
    )
    .get();

  return invite ? { invite, status: inviteStatus(invite) } : null;
}

/** Lets a guest through while their visit lasts, and refuses anyone else. */
export async function isGuest(
  request: Request,
  context: AppLoadContext,
): Promise<GuestInvite> {
  const visit = await getGuestVisit(request, context);
  if (visit?.status !== "signedIn") {
    throw new Response("Unauthorized", { status: 401 });
  }
  return visit.invite;
}

/** Whether a resident is signed in here, in which case they're no guest. */
export async function hasResidentSession(
  request: Request,
  context: AppLoadContext,
): Promise<boolean> {
  const session = await getAuth(context).api.getSession({
    headers: request.headers,
  });
  return session !== null;
}

/**
 * Uses up an invite and starts the visit. Returns the `Set-Cookie` header, or
 * null when the invite can't be used (anymore).
 *
 * The checks are part of the update itself, so of two presses at the same
 * moment only one can win.
 */
export async function startVisit(
  token: string,
  db: Database,
): Promise<string | null> {
  const now = new Date();
  const sessionToken = createToken();

  const invite = await db
    .update(schema.guestInvites)
    .set({
      signedInAt: now,
      accessEndsAt: new Date(now.getTime() + VISIT_LENGTH_MS),
      sessionTokenHash: await hashToken(sessionToken),
    })
    .where(
      and(
        eq(schema.guestInvites.tokenHash, await hashToken(token)),
        isNull(schema.guestInvites.signedInAt),
        isNull(schema.guestInvites.revokedAt),
        gt(schema.guestInvites.expiresAt, now),
      ),
    )
    .returning()
    .get();

  if (!invite) return null;

  await db.insert(schema.activityLogs).values(
    createActivityLogData(
      { guestInviteId: invite.id },
      "signed_in",
      "guest",
      String(invite.id),
      { accessEndsAt: invite.accessEndsAt?.toISOString() },
    ),
  );

  return guestCookie.serialize(sessionToken);
}

/** Ends the visit for good. Returns the `Set-Cookie` header that clears it. */
export async function endVisit(
  request: Request,
  context: AppLoadContext,
): Promise<string> {
  const visit = await getGuestVisit(request, context);
  if (visit?.status === "signedIn") {
    await getDatabase(context)
      .update(schema.guestInvites)
      .set({ accessEndsAt: new Date() })
      .where(eq(schema.guestInvites.id, visit.invite.id));
  }
  return guestCookie.serialize("", { maxAge: 0 });
}

/** The admin who sent an invite, or null if they've since been removed. */
export async function findInviter(invite: GuestInvite, db: Database) {
  const inviter = await db
    .select({ name: schema.users.name, email: schema.users.email })
    .from(schema.users)
    .where(eq(schema.users.id, invite.invitedBy))
    .get();
  return inviter ?? null;
}
