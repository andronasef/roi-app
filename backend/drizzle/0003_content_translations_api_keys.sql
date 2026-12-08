CREATE TABLE `admin_api_keys` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`key_hash` text NOT NULL,
	`key_prefix` text NOT NULL,
	`created_by_email` text NOT NULL,
	`created_at` integer NOT NULL,
	`last_used_at` integer,
	`revoked_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admin_api_keys_hash_idx` ON `admin_api_keys` (`key_hash`);--> statement-breakpoint
CREATE INDEX `admin_api_keys_prefix_idx` ON `admin_api_keys` (`key_prefix`);--> statement-breakpoint
ALTER TABLE `blessings` ADD `translations_json` text;--> statement-breakpoint
ALTER TABLE `names_of_god` ADD `translations_json` text;--> statement-breakpoint
ALTER TABLE `verses` ADD `translations_json` text;