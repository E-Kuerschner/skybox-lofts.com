import { describe, test, expect, beforeEach, mock, spyOn } from "bun:test";
import { eq } from "drizzle-orm";
import { Database } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AppLoadContext } from "react-router";
import * as schema from "../../database/schema";
import { createTestDatabase, seedUser, type TestDatabase } from "../helpers/db";
import { makeFormRequest, makeTestContext } from "../helpers/context";
import { lastResendRequest } from "../mocks/handlers/resend";

// mock.module() must be called before the dynamic imports below. The factory
// reads `testDb` lazily, so updating it in beforeEach is picked up per test.
let testDb: TestDatabase;

mock.module("~/util/database.server", () => ({
  getDatabase: () => testDb,
}));

const Guest = await import("~/routes/Guest");
const Accept = await import("~/routes/Guest/Accept");
const guestDownload = await import("~/routes/guestDownload");
const documentDownload = await import("~/routes/documentDownload");
const guestActions = await import("~/routes/ResidentManagement/guestActions");
const Management = await import("~/routes/ResidentManagement");
const Activity = await import("~/routes/Activity");
const { isAuthenticated } = await import("~/util/authHelpers.server");
const { inviteExpiry } = await import("~/guest/guestInvite");
const { signIn, requestWithCookie, toCookieHeader, BASE_URL } = await import(
  "../helpers/auth"
);

const DAY = 24 * 60 * 60 * 1000;
const DOCUMENT_KEY = "building-info/House%20rules.pdf";

const GUEST = {
  intent: "create",
  firstName: "Dana",
  lastName: "Whitfield",
  email: "Dana@WhitfieldLaw.com",
  reason: "Buyer's attorney, Unit 402 sale",
};

/** A bucket holding one document guests may see, and one stray file. */
function contextWithDocuments(): AppLoadContext {
  const context = makeTestContext();
  const files = [DOCUMENT_KEY, "private/secrets.pdf"];
  context.cloudflare.env.DOCUMENTS = {
    list: async ({ prefix }: { prefix: string }) => ({
      objects: files
        .filter((key) => key.startsWith(prefix))
        .map((key) => ({ key, uploaded: new Date("2026-01-15") })),
    }),
    get: async (key: string) =>
      files.includes(key)
        ? { body: "file", httpEtag: '"1"', writeHttpMetadata: () => {} }
        : null,
  } as unknown as R2Bucket;
  return context;
}

// The route types want more than these functions read
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const args = (request: Request): any => ({
  request,
  context: contextWithDocuments(),
  params: {},
});

/** Run something that should throw a Response, and hand that back. */
async function thrownBy(run: Promise<unknown>): Promise<Response> {
  try {
    await run;
  } catch (error) {
    return error as Response;
  }
  throw new Error("Expected a Response to be thrown");
}

let adminCookie: string;

function manage(fields: Record<string, string>, cookie = adminCookie) {
  const request = makeFormRequest(
    `${BASE_URL}/resident/management/guests`,
    fields,
  );
  request.headers.set("Cookie", cookie);
  return guestActions.action(args(request));
}

const latestInvite = () =>
  testDb.select().from(schema.guestInvites).all().at(-1)!;

const changeInvite = (
  values: Partial<typeof schema.guestInvites.$inferInsert>,
) =>
  testDb
    .update(schema.guestInvites)
    .set(values)
    .where(eq(schema.guestInvites.id, latestInvite().id))
    .run();

/** Invites the guest and returns the path from the email they received. */
async function invite(fields: Partial<typeof GUEST> = {}) {
  expect(await manage({ ...GUEST, ...fields })).toMatchObject({
    success: true,
  });
  const html = lastResendRequest!.html as string;
  return html.match(/href="[^"]*(\/guest\/accept\?token=[^"]+)"/)![1];
}

const openLink = (path: string, cookie?: string) =>
  Accept.loader(args(requestWithCookie(path, cookie)));

/** Presses "Sign in"; the guest's cookie, or null when it didn't work. */
async function pressSignIn(path: string) {
  try {
    await Accept.action(args(new Request(BASE_URL + path, { method: "POST" })));
    return null;
  } catch (response) {
    expect((response as Response).headers.get("Location")).toBe("/guest");
    return toCookieHeader(response as Response);
  }
}

const openGuestPage = (cookie?: string) =>
  Guest.loader(args(requestWithCookie("/guest", cookie)));

const download = (key: string, cookie?: string) =>
  guestDownload.loader(
    args(
      requestWithCookie(
        `/guest/download?key=${encodeURIComponent(key)}`,
        cookie,
      ),
    ),
  );

beforeEach(async () => {
  testDb = createTestDatabase();
  const admin = seedUser(testDb, {
    email: "admin@test.com",
    name: "Root Admin",
    role: "admin",
    unitNumber: 733,
  });
  testDb
    .insert(schema.boardMembers)
    .values([{ role: "President", userId: admin.id }, { role: "Secretary" }])
    .run();
  adminCookie = await signIn(admin.email);
});

describe("inviting a guest", () => {
  test("emails a link, with replies going to the admin", async () => {
    await invite();

    expect(lastResendRequest).toMatchObject({
      to: ["dana@whitfieldlaw.com"],
      reply_to: "admin@test.com",
    });
    expect(lastResendRequest!.html).not.toContain("402");
    // Guests must never end up among the residents
    expect(testDb.select().from(schema.users).all()).toHaveLength(1);
  });

  test("escapes names in the email", async () => {
    await invite({ firstName: "<b>Dana</b>" });
    expect(lastResendRequest!.html).toContain("&lt;b&gt;Dana&lt;/b&gt;");
  });

  test("needs every field, including the reason", async () => {
    expect(await manage({ ...GUEST, reason: "  " })).toMatchObject({
      success: false,
    });
    expect(testDb.select().from(schema.guestInvites).all()).toEqual([]);
  });

  test("refuses someone who is already a resident", async () => {
    seedUser(testDb, { email: "Dana@whitfieldlaw.com" });
    expect(await manage(GUEST)).toMatchObject({ success: false });
  });

  test("refuses a second invite while one still works", async () => {
    const link = await invite();
    expect(await manage(GUEST)).toMatchObject({ success: false });

    await pressSignIn(link);
    expect(await manage(GUEST)).toMatchObject({ success: false });

    changeInvite({ accessEndsAt: new Date(Date.now() - 1) });
    expect(await manage(GUEST)).toMatchObject({ success: true });
  });

  test("leaves nothing behind when the email can't be sent", async () => {
    const consoleSpy = spyOn(console, "error").mockImplementation(() => {});
    const { server } = await import("../mocks/server");
    const { http, HttpResponse } = await import("msw");
    server.use(
      http.post("https://api.resend.com/emails", () =>
        HttpResponse.json(
          { name: "validation_error", message: "Invalid to" },
          { status: 422 },
        ),
      ),
    );

    expect(await manage(GUEST)).toMatchObject({ success: false });
    expect(testDb.select().from(schema.guestInvites).all()).toEqual([]);
    expect(testDb.select().from(schema.activityLogs).all()).toEqual([]);
    consoleSpy.mockRestore();
  });

  test("only admins can invite or revoke", async () => {
    await invite();
    seedUser(testDb, { email: "owner@test.com", role: "owner" });
    const ownerCookie = await signIn("owner@test.com");

    expect(
      await manage({ ...GUEST, email: "new@test.com" }, ownerCookie),
    ).toMatchObject({ success: false });
    expect(
      await manage(
        { intent: "revoke", recordId: String(latestInvite().id) },
        ownerCookie,
      ),
    ).toMatchObject({ success: false });
    expect(latestInvite().revokedAt).toBeNull();
    expect((await thrownBy(manage(GUEST, ""))).status).toBe(401);
  });

  test("an invite is good for six months", () => {
    expect(inviteExpiry(new Date("2026-10-09T12:00:00Z"))).toEqual(
      new Date("2027-04-09T12:00:00Z"),
    );
    expect(inviteExpiry(new Date("2026-08-31T12:00:00Z"))).toEqual(
      new Date("2027-02-28T12:00:00Z"),
    );
  });
});

describe("signing in", () => {
  test("opening the link doesn't use up the invite", async () => {
    const link = await invite();
    await openLink(link);

    expect(await openLink(link)).toMatchObject({
      state: "welcome",
      firstName: "Dana",
      inviterName: "Root Admin",
    });
    expect(await pressSignIn(link)).not.toBeNull();
  });

  test("works once, even with two presses at the same moment", async () => {
    const link = await invite();
    const cookies = await Promise.all([pressSignIn(link), pressSignIn(link)]);

    expect(cookies.filter(Boolean)).toHaveLength(1);
    expect(await openLink(link)).toMatchObject({
      state: "notice",
      notice: { status: "signedIn" },
    });
  });

  test("the same browser goes straight back in through the link", async () => {
    const link = await invite();
    const cookie = (await pressSignIn(link))!;
    const response = await thrownBy(openLink(link, cookie));
    expect(response.headers.get("Location")).toBe("/guest");
  });

  test("doesn't work once expired or revoked", async () => {
    const link = await invite();
    changeInvite({ expiresAt: new Date(Date.now() - 1) });
    expect(await pressSignIn(link)).toBeNull();
    expect(await openLink(link)).toMatchObject({
      notice: { status: "expired" },
    });

    changeInvite({ expiresAt: new Date(Date.now() + DAY) });
    await manage({ intent: "revoke", recordId: String(latestInvite().id) });
    expect(await pressSignIn(link)).toBeNull();
    expect(await openLink(link)).toMatchObject({
      notice: { status: "revoked" },
    });
  });

  test("an unknown link says nothing about any invite", async () => {
    await invite();
    for (const path of ["/guest/accept", "/guest/accept?token=made-up"]) {
      expect(await openLink(path)).toEqual({ state: "unknown" });
      expect(await pressSignIn(path)).toBeNull();
    }
    expect(await openGuestPage()).toEqual({ state: "unknown" });
    expect(await openGuestPage("guest-session=made-up")).toEqual({
      state: "unknown",
    });
  });

  test("signed-in residents go to the resident site instead", async () => {
    const link = await invite();
    const response = await thrownBy(openLink(link, adminCookie));
    expect(response.headers.get("Location")).toBe("/resident");
    expect(latestInvite().signedInAt).toBeNull();
  });
});

describe("visiting", () => {
  let cookie: string;

  beforeEach(async () => {
    cookie = (await pressSignIn(await invite()))!;
  });

  test("shows documents and the board, without private details", async () => {
    const data = await openGuestPage(cookie);

    expect(data).toMatchObject({ state: "visiting", firstName: "Dana" });
    const sent = JSON.stringify(data);
    expect(sent).toContain("House rules");
    expect(sent).toContain("admin@test.com");
    expect(sent).not.toContain("733");
    expect(sent).not.toContain("unitNumber");
    expect(sent).not.toContain("attorney");
  });

  test("downloads documents, but nothing else in the bucket", async () => {
    expect((await download(DOCUMENT_KEY, cookie)).status).toBe(200);
    expect((await thrownBy(download("private/secrets.pdf", cookie))).status).toBe(
      404,
    );
    expect((await thrownBy(download(DOCUMENT_KEY))).status).toBe(401);
  });

  test("the cookie opens nothing meant for residents", async () => {
    const request = requestWithCookie("/resident", cookie);
    expect(
      (await thrownBy(isAuthenticated(request, makeTestContext()))).headers.get(
        "Location",
      ),
    ).toBe("/resident/login");
    expect(
      (
        await thrownBy(
          documentDownload.loader(
            args(
              requestWithCookie(
                `/resident/documents/download?key=${DOCUMENT_KEY}`,
                cookie,
              ),
            ),
          ),
        )
      ).status,
    ).toBe(302);
  });

  async function expectShutOut(status: string) {
    expect(await openGuestPage(cookie)).toMatchObject({
      state: "notice",
      notice: { status },
    });
    expect((await thrownBy(download(DOCUMENT_KEY, cookie))).status).toBe(401);
  }

  test("ends seven days after signing in", async () => {
    const { signedInAt, accessEndsAt } = latestInvite();
    expect(accessEndsAt!.getTime() - signedInAt!.getTime()).toBe(7 * DAY);

    changeInvite({ accessEndsAt: new Date(Date.now() - 1) });
    await expectShutOut("used");
  });

  test("ends as soon as an admin revokes it", async () => {
    await manage({ intent: "revoke", recordId: String(latestInvite().id) });
    await expectShutOut("revoked");
  });

  test("ends for good when they sign out", async () => {
    const response = await thrownBy(
      Guest.action(args(requestWithCookie("/guest", cookie))),
    );
    expect(response.headers.get("Set-Cookie")).toContain("Max-Age=0");
    // Even for someone who kept a copy of the cookie
    await expectShutOut("used");
  });

  test("ends when they become a resident", async () => {
    const request = makeFormRequest(`${BASE_URL}/resident/management`, {
      intent: "create",
      firstName: "Dana",
      lastName: "Whitfield",
      email: GUEST.email,
      unitNumber: "402",
      role: "owner",
    });
    request.headers.set("Cookie", adminCookie);
    await Management.action(args(request));
    await expectShutOut("revoked");
  });
});

describe("keeping track", () => {
  test("groups a guest's invites and never sends the hashes", async () => {
    await invite();
    await manage({ intent: "revoke", recordId: String(latestInvite().id) });
    await invite({ email: "dana@whitfieldlaw.com" });

    const { guests, users } = await Management.loader(
      args(requestWithCookie("/resident/management", adminCookie)),
    );
    expect(users).toHaveLength(1);
    expect(guests).toHaveLength(1);
    expect(guests[0]).toMatchObject({
      status: "waiting",
      invitedByName: "Root Admin",
      earlier: [{ status: "revoked", revokedByName: "Root Admin" }],
    });
    expect(JSON.stringify(guests)).not.toMatch(/hash/i);
  });

  test("logs what admins and guests did under their own names", async () => {
    await pressSignIn(await invite());
    await manage({ intent: "revoke", recordId: String(latestInvite().id) });

    const { activities, uniqueUsers } = await Activity.loader(
      args(requestWithCookie("/resident/activity", adminCookie)),
    );
    const byAction = Object.fromEntries(activities.map((a) => [a.action, a]));

    expect(byAction.invited).toMatchObject({
      userName: "Root Admin",
      guestEmail: null,
    });
    expect(byAction.revoked).toMatchObject({ userName: "Root Admin" });
    expect(byAction.signed_in).toMatchObject({
      userId: null,
      userName: null,
      guestEmail: "dana@whitfieldlaw.com",
    });
    expect(uniqueUsers).toHaveLength(1);
  });
});

test("the migrations keep existing activity log entries", () => {
  const folder = resolve(import.meta.dirname, "../../database/migrations");
  const files = readdirSync(folder)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const sqlite = new Database(":memory:");
  const run = (names: string[]) =>
    names.forEach((name) =>
      sqlite.exec(readFileSync(resolve(folder, name), "utf8")),
    );

  run(files.filter((name) => name < "0014"));
  sqlite.exec(`
    INSERT INTO users (id, name, email, email_verified, created_at, updated_at, unit_number)
      VALUES ('u1', 'Root Admin', 'admin@test.com', 1, 1, 1, 1);
    INSERT INTO activity_logs (id, user_id, action, entity_type, entity_id, metadata, created_at)
      VALUES (7, 'u1', 'created', 'document', 'd1', '{"filename":"a.pdf"}', 1234);
  `);
  run(files.filter((name) => name >= "0014"));

  expect(sqlite.query("SELECT * FROM activity_logs").all()).toEqual([
    {
      id: 7,
      user_id: "u1",
      guest_invite_id: null,
      action: "created",
      entity_type: "document",
      entity_id: "d1",
      metadata: '{"filename":"a.pdf"}',
      created_at: 1234,
    },
  ]);
});
