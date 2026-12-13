CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  avatar TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE journeys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id),
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  cover TEXT,
  visibility TEXT NOT NULL DEFAULT 'private',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID NOT NULL REFERENCES journeys (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  photo TEXT,
  position INTEGER NOT NULL,
  step_date DATE NOT NULL
);

CREATE TABLE comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID NOT NULL REFERENCES journeys (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id),
  content TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMP
);

CREATE TABLE tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE journey_tags (
  journey_id UUID NOT NULL REFERENCES journeys (id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES tags (id),
  PRIMARY KEY (journey_id, tag_id)
);

CREATE VIEW journey_stats AS
SELECT
  journeys.id AS journey_id,
  (SELECT COUNT(*)::int FROM steps WHERE steps.journey_id = journeys.id) AS step_count,
  (SELECT COUNT(*)::int FROM comments WHERE comments.journey_id = journeys.id AND comments.deleted_at IS NULL) AS comment_count
FROM journeys;
