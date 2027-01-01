CREATE TABLE `career_profiles` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`profile_json` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	`photo_data` text,
	`photo_mime` text,
	`photo_updated_at` text
);
