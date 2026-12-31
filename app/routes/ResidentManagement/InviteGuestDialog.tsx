import { CalendarIcon, ClockIcon, EyeIcon, TicketIcon } from "lucide-react";
import { Callout } from "~/components/Callout";
import { CrudFormDialog } from "~/components/crud/CrudFormDialog";
import { RequiredMark } from "~/components/FormSection";
import { IconList, IconListItem } from "~/components/IconList";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  GUEST_CAN_SEE,
  inviteExpiry,
  VISIT_LENGTH_DAYS,
} from "~/guest/guestInvite";
import { formatShortDate } from "~/util/buildingDates";
import { GUEST_ACTION_PATH, type Guest } from "./types";

/** The form that invites a one-time guest, filled in when inviting again. */
export function InviteGuestDialog({
  open,
  onOpenChange,
  previous,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The guest being invited again, if they've been here before. */
  previous: Guest | null;
  onSuccess: (message: string) => void;
}) {
  return (
    <CrudFormDialog
      open={open}
      onOpenChange={onOpenChange}
      mode="create"
      entityName="guest"
      action={GUEST_ACTION_PATH}
      title={previous ? "Invite Them Again" : "Invite a Guest"}
      description="For someone who doesn't live here but needs to see building documents, like an attorney or appraiser. They'll get an email with a one-time sign-in link."
      submitLabel="Send Guest Invite"
      pendingLabel="Sending..."
      onSuccess={onSuccess}
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <TextField
            name="firstName"
            label="First Name"
            defaultValue={previous?.firstName}
          />
          <TextField
            name="lastName"
            label="Last Name"
            defaultValue={previous?.lastName}
          />
        </div>
        <TextField
          name="email"
          type="email"
          label="Email Address"
          pattern="[^@\s]+@[^@\s]+\.[^@\s]+"
          defaultValue={previous?.email}
        />
        <TextField
          name="reason"
          label="Why do they need access?"
          placeholder="Buyer's attorney, Unit 402 sale"
          maxLength={200}
          defaultValue={previous?.reason}
          helperText="Shown in the guest list and Activity Log, so everyone knows why they were let in."
        />
      </div>

      <Callout tone="neutral" title="How guest access works">
        <IconList>
          <IconListItem icon={TicketIcon}>
            The link in their email works for <Strong>one sign-in</Strong>.
          </IconListItem>
          <IconListItem icon={ClockIcon}>
            Once they sign in, they can use the website for{" "}
            <Strong>{VISIT_LENGTH_DAYS} days</Strong>.
          </IconListItem>
          <IconListItem icon={CalendarIcon}>
            If they don't sign in by{" "}
            <Strong>{formatShortDate(inviteExpiry(new Date()))}</Strong>, the
            invite expires.
          </IconListItem>
          <IconListItem icon={EyeIcon}>
            They can read {GUEST_CAN_SEE.join(" and ")}. You can revoke access
            any time.
          </IconListItem>
        </IconList>
      </Callout>
    </CrudFormDialog>
  );
}

function Strong({ children }: { children: React.ReactNode }) {
  return <strong className="font-semibold">{children}</strong>;
}

function TextField({
  name,
  label,
  ...props
}: React.ComponentProps<typeof Input> & { name: string; label: string }) {
  const id = `guest-${name}`;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id} className="gap-0">
        {label}
        <RequiredMark />
      </Label>
      <Input id={id} name={name} required {...props} />
    </div>
  );
}
