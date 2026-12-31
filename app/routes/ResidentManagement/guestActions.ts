import type { Route } from "./+types/guestActions";
import { runAdminAction } from "~/util/crud/adminAction.server";
import { inviteGuest, revokeGuest } from "./guests.server";

/** Where the "One-time guests" tab sends its changes. */
export async function action({ request, context }: Route.ActionArgs) {
  return runAdminAction(
    { request, context },
    { create: inviteGuest, revoke: revokeGuest },
    {
      forbiddenMessage:
        "Only building administrators can invite guests. If you think you should have access, please contact a board member.",
    },
  );
}
