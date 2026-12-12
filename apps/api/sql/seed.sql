INSERT INTO users (id, email, password_hash, name, role) VALUES
  ('00000000-0000-0000-0000-000000000001', 'admin@test.fr', '$2b$12$pzLNwZeT1HCO5Sge2BhN6eQmP3em4LmCsv2N/pV55RXshqtZI.lP2', 'Admin', 'admin'),
  ('00000000-0000-0000-0000-000000000002', 'alice@test.fr', '$2b$12$pzLNwZeT1HCO5Sge2BhN6eQmP3em4LmCsv2N/pV55RXshqtZI.lP2', 'Alice', 'user'),
  ('00000000-0000-0000-0000-000000000003', 'bob@test.fr', '$2b$12$pzLNwZeT1HCO5Sge2BhN6eQmP3em4LmCsv2N/pV55RXshqtZI.lP2', 'Bob', 'user');

INSERT INTO journeys (id, user_id, title, summary, visibility) VALUES
  ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000002', 'Japon', 'Deux semaines entre Tokyo et Kyoto', 'public'),
  ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000002', 'Bretagne', 'Un week-end au bord de la mer', 'private'),
  ('00000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000003', 'Islande', 'Road trip autour de l''île', 'public');

INSERT INTO steps (journey_id, title, description, position, step_date) VALUES
  ('00000000-0000-0000-0000-000000000011', 'Tokyo', 'Arrivée et Shibuya', 1, '2026-04-01'),
  ('00000000-0000-0000-0000-000000000011', 'Kyoto', 'Temples et jardins', 2, '2026-04-08'),
  ('00000000-0000-0000-0000-000000000013', 'Reykjavik', 'Départ du road trip', 1, '2026-07-10');

INSERT INTO comments (journey_id, user_id, content) VALUES
  ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000003', 'Superbe carnet !'),
  ('00000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000002', 'Ça donne envie');

INSERT INTO tags (id, name) VALUES
  ('00000000-0000-0000-0000-000000000021', 'asie'),
  ('00000000-0000-0000-0000-000000000022', 'nature');

INSERT INTO journey_tags (journey_id, tag_id) VALUES
  ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000021'),
  ('00000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000022');
