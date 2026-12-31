import type { Route } from "./+types/index";
import { ClockIcon, LogOutIcon } from "lucide-react";
import { Form, redirect } from "react-router";
import { BannerHeader } from "~/components/BannerHeader";
import { Callout } from "~/components/Callout";
import { ListHeading } from "~/components/ListHeading";
import TextLogo from "~/components/text-logo.svg";
import { Button } from "~/components/ui/button";
import {
  endVisit,
  getGuestVisit,
  hasResidentSession,
} from "~/guest/guestAccess.server";
import { BoardSeatList } from "~/routes/BoardMembers/BoardSeatList";
import { fetchBoardSeats } from "~/routes/BoardMembers/boardMembers.server";
import { DocumentBrowser } from "~/routes/Documents/DocumentBrowser";
import { fetchDocumentGroups } from "~/routes/Documents/documents.server";
import { formatLongDate } from "~/util/buildingDates";
import { getDatabase } from "~/util/database.server";
import { GuestNotice, UnknownInviteNotice } from "./GuestNotice";
import { toNotice } from "./notice.server";

export function headers() {
  return { "Cache-Control": "no-store" };
}

/** Everything a one-time guest can see, on one page. */
export async function loader({ request, context }: Route.LoaderArgs) {
  if (await hasResidentSession(request, context)) throw redirect("/resident");

  const visit = await getGuestVisit(request, context);
  if (!visit || visit.status === "waiting") {
    return { state: "unknown" as const };
  }

  const { invite, status } = visit;
  const db = getDatabase(context);
  if (status !== "signedIn") {
    return {
      state: "notice" as const,
      notice: await toNotice(invite, status, db),
    };
  }

  const [groups, seats] = await Promise.all([
    fetchDocumentGroups(context),
    fetchBoardSeats(db),
  ]);

  return {
    state: "visiting" as const,
    firstName: invite.firstName,
    accessEndsAt: invite.accessEndsAt,
    groups,
    // Picked field by field: guests aren't told who lives where, so unit
    // numbers must not even be sent to their browser
    seats: seats.map(({ id, role, name, email }) => ({
      id,
      role,
      name,
      email,
    })),
  };
}

/** The page's only action is signing out. */
export async function action({ request, context }: Route.ActionArgs) {
  throw redirect("/", {
    headers: { "Set-Cookie": await endVisit(request, context) },
  });
}

export default function GuestAccess({ loaderData }: Route.ComponentProps) {
  if (loaderData.state === "unknown") return <UnknownInviteNotice />;
  if (loaderData.state === "notice") {
    return <GuestNotice notice={loaderData.notice} />;
  }

  const { firstName, accessEndsAt, groups, seats } = loaderData;

  return (
    <div className="min-h-dvh site-bg">
      <BannerHeader className="justify-between px-3 pt-4 pb-4 md:px-8">
        <div className="flex items-start justify-between">
          <a
            href="/"
            aria-label="Go home"
            className="mx-auto mb-2 md:mx-0 md:mb-0 md:w-48"
          >
            <img src={TextLogo} alt="Skybox Lofts" />
          </a>
          <SignOutButton className="hidden md:flex" />
        </div>
        <div className="flex items-center justify-between md:items-end">
          <h1 className="text-2xl font-semibold text-white text-shadow-lg/50 md:text-4xl">
            Guest Access
          </h1>
          <SignOutButton className="md:hidden" />
          <span className="hidden text-white text-shadow-lg/50 md:inline">
            Hello, <span className="text-emerald-300">{firstName}</span>
          </span>
        </div>
      </BannerHeader>

      <main className="flex flex-col gap-7 p-3 pb-10 md:p-8">
        {accessEndsAt && (
          <Callout
            tone="neutral"
            icon={ClockIcon}
            title={`You're visiting as a guest until ${formatLongDate(accessEndsAt)}`}
          >
            Download anything you'll need after that. If you sign out early,
            you'll need a new invite to come back.
          </Callout>
        )}

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <DocumentBrowser
            groups={groups}
            downloadPath="/guest/download"
            description="Building documents, meeting notes and financials. Tap a document's name to download it."
          />
          <section className="flex flex-col gap-5">
            <ListHeading
              title="Board Members"
              description="Questions about the building? Email any of them."
            />
            <BoardSeatList seats={seats} inviteToServe={false} />
          </section>
        </div>
      </main>
    </div>
  );
}

function SignOutButton({ className }: { className?: string }) {
  return (
    <Form method="post" className={className}>
      <Button
        type="submit"
        variant="ghost"
        className="-mr-3 text-white hover:bg-white/20 hover:text-white"
      >
        <LogOutIcon />
        Sign out
      </Button>
    </Form>
  );
}
