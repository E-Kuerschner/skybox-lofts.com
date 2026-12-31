import type { Route } from "./+types/Accept";
import { ClockIcon, FileTextIcon, TicketIcon } from "lucide-react";
import { Form, redirect, useNavigation } from "react-router";
import { Callout } from "~/components/Callout";
import { IconList, IconListItem } from "~/components/IconList";
import { StandaloneCard } from "~/components/StandaloneCard";
import { Button } from "~/components/ui/button";
import {
  findInviteByToken,
  findInviter,
  getGuestVisit,
  hasResidentSession,
  startVisit,
} from "~/guest/guestAccess.server";
import {
  inviteStatus,
  VISIT_LENGTH_DAYS,
  VISIT_LENGTH_MS,
} from "~/guest/guestInvite";
import { formatLongDate } from "~/util/buildingDates";
import { getDatabase } from "~/util/database.server";
import { GuestNotice, UnknownInviteNotice } from "./GuestNotice";
import { toNotice } from "./notice.server";

// The address holds the invite's code, so keep it out of caches and out of
// what other websites are told
export function headers() {
  return { "Referrer-Policy": "same-origin", "Cache-Control": "no-store" };
}

/**
 * Only shows the invite. Email programs open links by themselves to check them,
 * so opening this page must never use the invite up.
 */
export async function loader({ request, context }: Route.LoaderArgs) {
  if (await hasResidentSession(request, context)) throw redirect("/resident");

  const db = getDatabase(context);
  const token = new URL(request.url).searchParams.get("token");
  const invite = await findInviteByToken(token, db);
  if (!invite) return { state: "unknown" as const };

  const status = inviteStatus(invite);
  if (status === "waiting") {
    const inviter = await findInviter(invite, db);
    return {
      state: "welcome" as const,
      firstName: invite.firstName,
      lastName: invite.lastName,
      inviterName: inviter?.name ?? null,
      accessWouldEndAt: new Date(Date.now() + VISIT_LENGTH_MS),
    };
  }

  if (status === "signedIn") {
    // Coming back through the email in the browser they signed in with
    const visit = await getGuestVisit(request, context);
    if (visit?.invite.id === invite.id) throw redirect("/guest");
  }

  return {
    state: "notice" as const,
    notice: await toNotice(invite, status, db),
  };
}

export async function action({ request, context }: Route.ActionArgs) {
  if (await hasResidentSession(request, context)) throw redirect("/resident");

  const token = new URL(request.url).searchParams.get("token") ?? "";
  const cookie = await startVisit(token, getDatabase(context));

  // Nothing to use up: the page reloads and explains why
  if (!cookie) return null;

  throw redirect("/guest", { headers: { "Set-Cookie": cookie } });
}

export default function AcceptGuestInvite({
  loaderData,
}: Route.ComponentProps) {
  const navigation = useNavigation();

  if (loaderData.state === "unknown") return <UnknownInviteNotice />;
  if (loaderData.state === "notice") {
    return <GuestNotice notice={loaderData.notice} />;
  }

  const { firstName, lastName, inviterName, accessWouldEndAt } = loaderData;

  return (
    <StandaloneCard
      title={`Welcome, ${firstName}`}
      description={`${
        inviterName
          ? `${inviterName} from the Skybox Lofts board`
          : "The Skybox Lofts board"
      } has given you one-time access to the building's documents.`}
    >
      <Form method="post" className="flex flex-col gap-5">
        <Callout tone="neutral" title="Before you sign in">
          <IconList>
            <IconListItem icon={TicketIcon}>
              You can sign in <strong className="font-semibold">once</strong>,
              so use the computer or phone you plan to read on.
            </IconListItem>
            <IconListItem icon={ClockIcon}>
              You'll have{" "}
              <strong className="font-semibold">
                {VISIT_LENGTH_DAYS} days
              </strong>
              , until {formatLongDate(accessWouldEndAt)}.
            </IconListItem>
            <IconListItem icon={FileTextIcon}>
              You can read and download documents, and see who is on the board.
            </IconListItem>
          </IconList>
        </Callout>
        <Button
          type="submit"
          variant="cta"
          size="lg"
          className="w-full"
          disabled={navigation.state !== "idle"}
        >
          Sign in
        </Button>
        <p className="text-[13px] text-muted-foreground">
          Not {firstName} {lastName}? Please close this page. The invite is only
          for them.
        </p>
      </Form>
    </StandaloneCard>
  );
}
