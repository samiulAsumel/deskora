-- Core schema for the Deskora marketplace. Monetary values are always
-- integer minor units (cents) + a currency code — never floats, to avoid
-- rounding drift in payment reconciliation.

-- Every user can be a buyer and/or a seller — no fixed employee/admin RBAC
-- (that was the old internal-tool model). is_admin gates platform-ops only.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  -- Bumped on password change to invalidate every existing session at once
  -- (checked against sessions.pwv_at_issue) — see docs/adr-0002.
  password_version INTEGER NOT NULL DEFAULT 0,
  display_name TEXT NOT NULL,
  avatar_r2_key TEXT,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

-- 1:1 with users, only present once someone lists something. Kept separate
-- from `users` so the common (buyer-only) read path never touches
-- Stripe/rating columns.
CREATE TABLE seller_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  bio TEXT,
  stripe_connect_account_id TEXT,
  stripe_onboarding_complete INTEGER NOT NULL DEFAULT 0,
  rating_avg REAL NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE TABLE listings (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES users(id),
  category TEXT NOT NULL CHECK (category IN ('desk', 'room', 'floor')),
  -- 'sale' only ever means a physical item (desk/furniture) changes hands;
  -- for room/floor listings it's loosely-worded space access, never a
  -- property-title transfer. Enforced in the app layer, not the schema.
  deal_type TEXT NOT NULL CHECK (deal_type IN ('rent', 'sale')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  location_text TEXT NOT NULL DEFAULT '',
  condition_notes TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'removed')),
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
-- Public browse/search: category + status is the primary filter.
CREATE INDEX idx_listings_category_status ON listings (category, status);
-- Seller's "my listings" dashboard.
CREATE INDEX idx_listings_seller ON listings (seller_id);

CREATE TABLE listing_images (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  r2_key TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_listing_images_listing ON listing_images (listing_id, sort_order);

-- Rent listings only. Materialised (not a date-range row) because SQLite has
-- no exclusion/overlap constraint — a UNIQUE slot key is how the D1 layer of
-- double-booking defence works (layer 2 of 3; layer 1 is ListingDO
-- serialization, layer 3 is the checkout idempotency key). See
-- docs/adr-0001-durable-object-per-listing.md.
CREATE TABLE availability_slots (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  slot_start TEXT NOT NULL,
  slot_end TEXT NOT NULL,
  order_id TEXT REFERENCES orders(id),
  UNIQUE (listing_id, slot_start)
);

-- Sale listings only. quantity_available is decremented atomically inside
-- ListingDO, never by a bare D1 UPDATE from a route handler.
CREATE TABLE stock (
  listing_id TEXT PRIMARY KEY REFERENCES listings(id),
  quantity_total INTEGER NOT NULL DEFAULT 1,
  quantity_available INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  buyer_id TEXT NOT NULL REFERENCES users(id),
  seller_id TEXT NOT NULL REFERENCES users(id),
  order_type TEXT NOT NULL CHECK (order_type IN ('rent', 'sale')),
  slot_start TEXT,
  slot_end TEXT,
  quantity INTEGER,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  platform_fee_minor INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment', 'paid', 'confirmed', 'completed', 'cancelled', 'disputed')),
  -- Protects the checkout endpoint against double-submit/retry — layer 3 of
  -- the double-booking defence.
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_orders_buyer ON orders (buyer_id);
CREATE INDEX idx_orders_seller ON orders (seller_id);
CREATE INDEX idx_orders_listing ON orders (listing_id);

-- Escrow state for a paid order. Held after checkout, released to the
-- seller's Stripe Connect account on buyer confirmation or auto-release
-- timer (M5) — the Upwork/Fiverr hold-then-release model.
CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
  stripe_payment_intent_id TEXT NOT NULL,
  stripe_transfer_id TEXT,
  escrow_status TEXT NOT NULL DEFAULT 'held' CHECK (escrow_status IN ('held', 'released', 'refunded')),
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE TABLE reviews (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
  reviewer_id TEXT NOT NULL REFERENCES users(id),
  listing_id TEXT NOT NULL REFERENCES listings(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body TEXT,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_reviews_listing ON reviews (listing_id);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  listing_id TEXT REFERENCES listings(id),
  order_id TEXT REFERENCES orders(id),
  sender_id TEXT NOT NULL REFERENCES users(id),
  recipient_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_messages_listing ON messages (listing_id);
CREATE INDEX idx_messages_order ON messages (order_id);

-- Mock driver (default) writes here too, surfaced in the admin Outbox — the
-- demo never depends on real WhatsApp/Twilio/Resend credentials existing.
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  channel TEXT NOT NULL CHECK (channel IN ('mock', 'email', 'sms', 'whatsapp')),
  template TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_notifications_user ON notifications (user_id);

-- Session/login-throttle state lives in D1, never a module-level variable —
-- Worker isolates share no memory.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  token_hash TEXT NOT NULL UNIQUE,
  password_version_at_issue INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_sessions_user ON sessions (user_id);

CREATE TABLE auth_attempts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  succeeded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_auth_attempts_email_time ON auth_attempts (email, created_at);

-- Third-party API keys for the public /api/v1 surface (M8).
CREATE TABLE api_keys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  key_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  revoked_at TEXT
);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
CREATE INDEX idx_audit_logs_entity ON audit_logs (entity_type, entity_id);
