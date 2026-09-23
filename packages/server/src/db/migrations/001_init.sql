CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE,
    github_id TEXT UNIQUE,
    device_id TEXT UNIQUE,
    display_name TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS endpoints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID REFERENCES users(id),
    path_token TEXT UNIQUE NOT NULL,
    name TEXT,
    description TEXT,
    secret TEXT,
    archived_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_endpoints_owner_id ON endpoints(owner_id);
CREATE INDEX IF NOT EXISTS idx_endpoints_path_token ON endpoints(path_token);

CREATE TABLE IF NOT EXISTS requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    endpoint_id UUID REFERENCES endpoints(id) NOT NULL,
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    query_json JSONB,
    headers_json JSONB NOT NULL,
    body_raw BYTEA,
    body_size INT DEFAULT 0,
    content_type TEXT,
    source_ip TEXT,
    tls_version TEXT,
    tls_cipher TEXT,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    dedupe_hash TEXT NOT NULL,
    sender_event_id TEXT,
    body_tsvector TSVECTOR,
    UNIQUE(endpoint_id, dedupe_hash)
);

CREATE INDEX IF NOT EXISTS idx_requests_endpoint_id_received_at ON requests(endpoint_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_endpoint_id_method ON requests(endpoint_id, method);
CREATE INDEX IF NOT EXISTS idx_requests_body_tsvector ON requests USING GIN (body_tsvector);

CREATE TABLE IF NOT EXISTS replays (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id UUID REFERENCES requests(id),
    destination TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    response_code INT,
    response_headers JSONB,
    response_body TEXT,
    sent_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS alert_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    endpoint_id UUID REFERENCES endpoints(id),
    name TEXT NOT NULL,
    condition_type TEXT NOT NULL,
    condition_value JSONB NOT NULL,
    notify_type TEXT NOT NULL,
    notify_target TEXT NOT NULL,
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);
