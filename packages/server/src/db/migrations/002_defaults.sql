ALTER TABLE users ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE endpoints ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE requests ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE replays ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE alert_rules ALTER COLUMN id SET DEFAULT gen_random_uuid();
