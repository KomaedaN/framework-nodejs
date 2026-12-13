export const users = {
  name: "users",
  columns: ["id", "email", "password_hash", "name", "role", "avatar", "created_at", "updated_at"],
};

export const journeys = {
  name: "journeys",
  columns: ["id", "user_id", "title", "summary", "cover", "visibility", "created_at", "updated_at"],
};

export const steps = {
  name: "steps",
  columns: ["id", "journey_id", "title", "description", "photo", "position", "step_date"],
};

export const comments = {
  name: "comments",
  columns: ["id", "journey_id", "user_id", "content", "created_at", "deleted_at"],
};

export const tags = { name: "tags", columns: ["id", "name"] };

export const journeyTags = { name: "journey_tags", columns: ["journey_id", "tag_id"] };

export const journeyStats = {
  name: "journey_stats",
  columns: ["journey_id", "step_count", "comment_count"],
};
