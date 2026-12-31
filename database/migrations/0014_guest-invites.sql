CREATE TABLE `guest_invites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`email` text NOT NULL,
	`reason` text NOT NULL,
	`token_hash` text NOT NULL,
	`session_token_hash` text,
	`invited_by` text NOT NULL,
	`revoked_by` text,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`signed_in_at` integer,
	`access_ends_at` integer,
	`revoked_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guest_invites_token_hash_unique` ON `guest_invites` (`token_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `guest_invites_session_token_hash_unique` ON `guest_invites` (`session_token_hash`);--> statement-breakpoint
CREATE INDEX `guest_invites_email_idx` ON `guest_invites` (`email`);--> statement-breakpoint
ALTER TABLE `activity_logs` ADD `guest_invite_id` integer REFERENCES guest_invites(id);