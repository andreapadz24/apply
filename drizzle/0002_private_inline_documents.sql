CREATE TABLE `document_inline_files` (
	`document_id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`data` text NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `document_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `inline_files_owner` ON `document_inline_files` (`owner_id`,`document_id`);