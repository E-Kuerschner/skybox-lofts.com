import { StatusIndicator } from "~/components/StatusIndicator";
import { describeAccess } from "./guestAccessCopy";
import type { Guest } from "./types";

/** Whether a guest can see the website, e.g. "Signed in · 5 days left". */
export function GuestAccessStatus({
  guest,
  short = false,
  className,
}: {
  guest: Guest;
  short?: boolean;
  className?: string;
}) {
  const { tone, label, shortLabel } = describeAccess(guest);
  return (
    <StatusIndicator tone={tone} className={className}>
      {short ? shortLabel : label}
    </StatusIndicator>
  );
}
