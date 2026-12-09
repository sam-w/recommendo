-- drizzle-kit adds a check by rebuilding the table; a column check needs only this one statement.
ALTER TABLE `recommendation` ADD `rating` integer CONSTRAINT "recommendation_rating_consumed_check" CHECK(rating is null or consumed_at is not null);
