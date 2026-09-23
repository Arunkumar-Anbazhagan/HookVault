-- Migration 003: Response Mocking, HMAC Verification, Request Replay & TTL Auto-Expiry

-- 1. Response Mocking columns on endpoints
ALTER TABLE endpoints ADD COLUMN IF NOT EXISTS response_status INT DEFAULT 200;
ALTER TABLE endpoints ADD COLUMN IF NOT EXISTS response_headers JSONB DEFAULT '{}'::jsonb;
ALTER TABLE endpoints ADD COLUMN IF NOT EXISTS response_body TEXT DEFAULT '{"received":true}';

-- 2. HMAC Verification configuration columns on endpoints
ALTER TABLE endpoints ADD COLUMN IF NOT EXISTS hmac_secret TEXT;
ALTER TABLE endpoints ADD COLUMN IF NOT EXISTS hmac_header TEXT;
ALTER TABLE endpoints ADD COLUMN IF NOT EXISTS hmac_algorithm TEXT DEFAULT 'sha256';
ALTER TABLE endpoints ADD COLUMN IF NOT EXISTS hmac_encoding TEXT DEFAULT 'hex';
ALTER TABLE endpoints ADD COLUMN IF NOT EXISTS hmac_prefix TEXT DEFAULT '';

-- 3. TTL-based Auto-Expiry column on endpoints
ALTER TABLE endpoints ADD COLUMN IF NOT EXISTS requests_ttl_seconds INT DEFAULT NULL;

-- 4. Tracking columns on requests
ALTER TABLE requests ADD COLUMN IF NOT EXISTS signature_status TEXT DEFAULT NULL;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS signature_details JSONB DEFAULT NULL;
ALTER TABLE requests ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ DEFAULT NULL;

-- 5. Indexes for fast filtering and expiration cleanup
CREATE INDEX IF NOT EXISTS idx_requests_expires_at ON requests(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_requests_signature_status ON requests(endpoint_id, signature_status);

-- 6. Ensure replays cascade-delete when an expired request is purged
ALTER TABLE replays DROP CONSTRAINT IF EXISTS replays_request_id_fkey;
ALTER TABLE replays ADD CONSTRAINT replays_request_id_fkey FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE;
