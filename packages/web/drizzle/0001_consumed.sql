ALTER TABLE `recommendation` ADD `consumed_at` integer;--> statement-breakpoint
-- Existing rows are content the user has consumed and recommended.
UPDATE `recommendation` SET `consumed_at` = `created_at`;
