-- TechCare Portal - PostgreSQL Database Schema
-- Compatible with PostgreSQL 15/16 (Local Docker, Neon Cloud, Supabase)

CREATE TABLE IF NOT EXISTS hardware_components (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('cpu', 'mainboard', 'ram', 'gpu', 'storage', 'psu', 'case')),
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  price INTEGER NOT NULL DEFAULT 0,
  warranty_months INTEGER NOT NULL DEFAULT 36,
  stock_qty INTEGER NOT NULL DEFAULT 10,
  specs JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hardware_components_category
  ON hardware_components (category);

CREATE TABLE IF NOT EXISTS warranty_records (
  serial_number TEXT PRIMARY KEY,
  product_name TEXT NOT NULL,
  category TEXT NOT NULL,
  brand TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  purchase_date DATE NOT NULL,
  warranty_months INTEGER NOT NULL DEFAULT 36,
  expiry_date DATE NOT NULL,
  invoice_code TEXT NOT NULL,
  previous_claims JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  ticket_code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  device_model TEXT NOT NULL,
  serial_number TEXT NOT NULL,
  warranty_status TEXT NOT NULL DEFAULT 'unknown',
  symptom_id TEXT NOT NULL,
  symptom_label TEXT NOT NULL,
  issue_description TEXT NOT NULL,
  accessories TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'received',
  technician_name TEXT NOT NULL DEFAULT 'Trương Kim Vinh',
  technician_notes TEXT NOT NULL DEFAULT '',
  estimated_cost INTEGER NOT NULL DEFAULT 0,
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  diagnostic_summary TEXT
);

CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets (status);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets (created_at DESC);

CREATE TABLE IF NOT EXISTS ticket_logs (
  id BIGSERIAL PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ticket_logs_ticket_id
  ON ticket_logs (ticket_id, created_at DESC);
