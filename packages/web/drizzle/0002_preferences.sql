CREATE TABLE `preferences` (
	`user_id` text PRIMARY KEY NOT NULL,
	`hidden_services` text DEFAULT '[]' NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
