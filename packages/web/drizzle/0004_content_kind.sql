ALTER TABLE `recommendation` ADD `kind` text DEFAULT 'tv' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `recommendation_user_kind_tmdb_unique` ON `recommendation` (`user_id`,`kind`,`tmdb_id`);--> statement-breakpoint
DROP INDEX `recommendation_user_tmdb_unique`;
