CREATE TABLE `application_documents` (
	`application_id` text NOT NULL,
	`document_id` text NOT NULL,
	`slot` text NOT NULL,
	PRIMARY KEY(`application_id`, `document_id`),
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`document_id`) REFERENCES `document_versions`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `application_documents_version` ON `application_documents` (`document_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `application_documents_single_slot` ON `application_documents` (`application_id`,`slot`) WHERE slot != 'other';--> statement-breakpoint
CREATE TABLE `applications` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`company` text NOT NULL,
	`role` text NOT NULL,
	`department` text,
	`job_url` text,
	`job_description` text,
	`applied_date` text,
	`country` text,
	`city` text,
	`work_mode` text,
	`work_details` text,
	`employment_type` text,
	`salary_kind` text,
	`salary_min` real,
	`salary_max` real,
	`currency` text,
	`bonus` text,
	`equity` text,
	`benefits` text,
	`compensation_notes` text,
	`status` text,
	`last_updated` text,
	`next_step` text,
	`interview_at` text,
	`recruiter_name` text,
	`recruiter_contact` text,
	`follow_up_date` text,
	`notes` text,
	`logo_domain` text,
	`logo_key` text,
	`ever_sent` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `applications_owner` ON `applications` (`owner_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `document_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`series_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`original_name` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`storage_key` text,
	`body` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `documents_owner` ON `document_versions` (`owner_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `application_events` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`application_id` text NOT NULL,
	`type` text NOT NULL,
	`title` text,
	`note` text,
	`happened_at` text NOT NULL,
	`previous_status` text,
	`status` text,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `events_application` ON `application_events` (`application_id`,`happened_at`);--> statement-breakpoint
CREATE TABLE `career_workspaces` (
	`owner_id` text PRIMARY KEY NOT NULL
);
