CREATE TABLE `intercession_people` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`name` text NOT NULL,
	`note` text
);
--> statement-breakpoint
ALTER TABLE `prayers` ADD `person_id` text;