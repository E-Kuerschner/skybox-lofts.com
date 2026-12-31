import { ClockIcon } from "lucide-react";
import { Link } from "react-router";
import { Callout } from "~/components/Callout";
import { StandaloneCard } from "~/components/StandaloneCard";
import { Button } from "~/components/ui/button";
import {
  VISIT_LENGTH_DAYS,
  VISIT_LENGTH_MS,
  type GuestInviteStatus,
} from "~/guest/guestInvite";
import { formatFullDate, formatLongDate } from "~/util/buildingDates";
import { contactHref } from "~/util/contactLinks";

/** What a guest is told when their invite doesn't let them in. */
export type GuestNoticeData = {
  status: Exclude<GuestInviteStatus, "waiting">;
  expiresAt: Date;
  signedInAt: Date | null;
  accessEndsAt: Date | null;
  /** Who to ask for a new invite; null if they're no longer around. */
  inviter: { name: string; email: string } | null;
};

/**
 * The page behind an invite that can't be used: already used, over, expired or
 * revoked.
 *
 * It names the admin who sent the invite, so only show it to someone holding a
 * real link or a guest's cookie. Everyone else gets `UnknownInviteNotice`.
 */
export function GuestNotice({ notice }: { notice: GuestNoticeData }) {
  const { title, description } = noticeCopy(notice);

  return (
    <StandaloneCard title={title} description={description}>
      <div className="flex flex-col gap-5">
        {notice.status === "signedIn" && notice.accessEndsAt && (
          <Callout
            tone="neutral"
            icon={ClockIcon}
            title="You may still be signed in"
          >
            Your access lasts until {formatLongDate(notice.accessEndsAt)}. Go to{" "}
            <Link to="/guest" className="link">
              skybox-lofts.com/guest
            </Link>{" "}
            on the same device and browser you used the first time.
          </Callout>
        )}
        {notice.inviter ? (
          <div className="flex flex-col gap-3">
            <Button asChild variant="cta" size="lg" className="w-full">
              <a href={contactHref("email", notice.inviter.email)}>
                Ask for a new invite
              </a>
            </Button>
            <p className="text-[13px] text-muted-foreground">
              This starts an email to {notice.inviter.name}, who invited you.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            If you need a new invite, please ask the person at the building
            you've been in touch with.
          </p>
        )}
      </div>
    </StandaloneCard>
  );
}

function noticeCopy(notice: GuestNoticeData): {
  title: string;
  description: string;
} {
  switch (notice.status) {
    case "signedIn":
      return {
        title: "This link has already been used",
        description: `Each invite signs you in once.${
          notice.signedInAt
            ? ` This one was used on ${formatLongDate(notice.signedInAt)}.`
            : ""
        }`,
      };
    case "used":
      return {
        title: lastedFullVisit(notice)
          ? `Your ${VISIT_LENGTH_DAYS} days are up`
          : "You've signed out",
        description: `${
          notice.accessEndsAt
            ? `Your guest access ended on ${formatLongDate(notice.accessEndsAt)}. `
            : ""
        }If you need more time, ask for a new invite.`,
      };
    case "expired":
      return {
        title: "This invite has expired",
        description: `It was good until ${formatFullDate(notice.expiresAt)}. If you still need to see building documents, ask for a new invite.`,
      };
    case "revoked":
      return {
        title: "This invite was turned off",
        description:
          "If you still need to see building documents, ask for a new invite.",
      };
  }
}

/** False when the guest ended the visit early by signing out. */
function lastedFullVisit({ signedInAt, accessEndsAt }: GuestNoticeData) {
  return (
    !signedInAt ||
    !accessEndsAt ||
    accessEndsAt.getTime() - signedInAt.getTime() >= VISIT_LENGTH_MS
  );
}

/** For a link we don't recognize. Says nothing about any invite. */
export function UnknownInviteNotice() {
  return (
    <StandaloneCard
      title="This link doesn't work"
      description="Please open the link in your invitation email again, or copy the whole link into your browser. If it still doesn't work, reply to that email to ask for a new one."
    />
  );
}
