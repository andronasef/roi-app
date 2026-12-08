CREATE TABLE `reading_marks` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`plan_id` text NOT NULL,
	`book` integer NOT NULL,
	`chapter` integer NOT NULL,
	`read_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `reading_marks_plan_idx` ON `reading_marks` (`plan_id`,`deleted_at`);--> statement-breakpoint
CREATE TABLE `reading_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`books_json` text NOT NULL,
	`days` integer NOT NULL,
	`start_date` text NOT NULL,
	`failed_at` integer
);
