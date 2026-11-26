ALTER TABLE `mem_verses` ADD `ref` text;--> statement-breakpoint
ALTER TABLE `mem_verses` ADD `text` text;--> statement-breakpoint
ALTER TABLE `mem_verses` ADD `text_female` text;--> statement-breakpoint
ALTER TABLE `mem_verses` ADD `category` text;--> statement-breakpoint
ALTER TABLE `mem_verses` ADD `source` text DEFAULT 'library' NOT NULL;--> statement-breakpoint
ALTER TABLE `mem_verses` ADD `manual_memorized` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `mem_verses` ADD `recordings_json` text;