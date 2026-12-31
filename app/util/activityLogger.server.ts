type ActivityAction =
  | "created"
  | "updated"
  | "deleted"
  | "invited"
  | "signed_in"
  | "revoked";
type EntityType =
  | "resident"
  | "document"
  | "board_member"
  | "contractor"
  | "guest";

/** Who did it: a resident's user id, or a one-time guest's invite. */
type Actor = string | { guestInviteId: number };

interface ActivityMetadata {
  residentName?: string;
  residentEmail?: string;
  unitNumber?: number;
  role?: string;
  filename?: string;
  category?: string;
  fileSize?: number;
  memberName?: string;
  memberRole?: string;
  // Board assignment fields
  position?: string;
  previousUserId?: string;
  assignedUserId?: string;
  assignedUserName?: string;
  note?: string;
  // Contractor fields
  contractorName?: string;
  serviceCount?: number;
  photoCount?: number;
  // One-time guest fields
  guestName?: string;
  reason?: string;
  accessEndsAt?: string;
}

export function createActivityLogData(
  actor: Actor,
  action: ActivityAction,
  entityType: EntityType,
  entityId: string | null,
  metadata: ActivityMetadata,
) {
  return {
    ...(typeof actor === "string" ? { userId: actor } : actor),
    action,
    entityType,
    entityId,
    metadata: JSON.stringify(metadata),
  };
}
