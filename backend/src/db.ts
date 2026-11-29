import { Pool, type QueryResultRow } from "pg";
import {
  BUILD_PRESETS,
  CASE_LIST,
  CPU_LIST,
  GPU_LIST,
  INITIAL_TICKETS,
  MAINBOARD_LIST,
  PSU_LIST,
  RAM_LIST,
  STORAGE_LIST,
  WARRANTY_RECORDS,
} from "./seed-data";
import type {
  CaseItem,
  ComponentCategory,
  CpuItem,
  FormFactor,
  GpuItem,
  HardwareCatalog,
  HardwareComponentRecord,
  MainboardItem,
  PsuItem,
  RamItem,
  RamType,
  SocketType,
  StorageItem,
} from "./types";

let pgPool: Pool | undefined;
let dbReadyPromise: Promise<void> | undefined;

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new DatabaseConfigError(
      "Chưa cấu hình biến môi trường DATABASE_URL (PostgreSQL)."
    );
  }

  if (!pgPool) {
    const needsSsl =
      connectionString.includes("sslmode=require") ||
      connectionString.includes("neon.tech") ||
      connectionString.includes("supabase.co") ||
      connectionString.includes("supabase.com");

    pgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
  }

  return pgPool;
}

const SCHEMA_SQL = `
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
`;

async function seedDatabaseIfEmpty(pool: Pool): Promise<void> {
  const compCountRes = await pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM hardware_components"
  );
  if (Number(compCountRes.rows[0]?.count ?? 0) === 0) {
    const insertSql = `
      INSERT INTO hardware_components (id, category, name, brand, price, warranty_months, stock_qty, specs)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
      ON CONFLICT (id) DO NOTHING
    `;

    for (const item of CPU_LIST) {
      await pool.query(insertSql, [
        item.id,
        "cpu",
        item.name,
        item.brand,
        item.price,
        item.warrantyMonths,
        12,
        JSON.stringify({
          socket: item.socket,
          generation: item.generation,
          cores: item.cores,
          tdp: item.tdp,
          hasIntegratedGpu: item.hasIntegratedGpu,
          tier: item.tier,
        }),
      ]);
    }

    for (const item of MAINBOARD_LIST) {
      await pool.query(insertSql, [
        item.id,
        "mainboard",
        item.name,
        item.brand,
        item.price,
        item.warrantyMonths,
        8,
        JSON.stringify({
          chipset: item.chipset,
          socket: item.socket,
          ramType: item.ramType,
          ramSlots: item.ramSlots,
          maxRamSpeed: item.maxRamSpeed,
          formFactor: item.formFactor,
          biosWarningGenerations: item.biosWarningGenerations ?? [],
          vrmTier: item.vrmTier,
        }),
      ]);
    }

    for (const item of RAM_LIST) {
      await pool.query(insertSql, [
        item.id,
        "ram",
        item.name,
        item.brand,
        item.price,
        item.warrantyMonths,
        18,
        JSON.stringify({
          type: item.type,
          capacityGb: item.capacityGb,
          sticks: item.sticks,
          speedMhz: item.speedMhz,
        }),
      ]);
    }

    for (const item of GPU_LIST) {
      await pool.query(insertSql, [
        item.id,
        "gpu",
        item.name,
        item.brand,
        item.price,
        item.warrantyMonths,
        item.tier === 0 ? 99 : 6,
        JSON.stringify({
          vramGb: item.vramGb,
          tdp: item.tdp,
          lengthMm: item.lengthMm,
          tier: item.tier,
        }),
      ]);
    }

    for (const item of STORAGE_LIST) {
      await pool.query(insertSql, [
        item.id,
        "storage",
        item.name,
        item.brand,
        item.price,
        item.warrantyMonths,
        20,
        JSON.stringify({
          interfaceType: item.interfaceType,
          capacityGb: item.capacityGb,
        }),
      ]);
    }

    for (const item of PSU_LIST) {
      await pool.query(insertSql, [
        item.id,
        "psu",
        item.name,
        item.brand,
        item.price,
        item.warrantyMonths,
        14,
        JSON.stringify({
          wattage: item.wattage,
          efficiency: item.efficiency,
        }),
      ]);
    }

    for (const item of CASE_LIST) {
      await pool.query(insertSql, [
        item.id,
        "case",
        item.name,
        item.brand,
        item.price,
        item.warrantyMonths,
        9,
        JSON.stringify({
          supportedFormFactors: item.supportedFormFactors,
          maxGpuLengthMm: item.maxGpuLengthMm,
        }),
      ]);
    }
  }

  const warrantyCountRes = await pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM warranty_records"
  );
  if (Number(warrantyCountRes.rows[0]?.count ?? 0) === 0) {
    const insertWarranty = `
      INSERT INTO warranty_records
        (serial_number, product_name, category, brand, customer_name, customer_phone, purchase_date, warranty_months, expiry_date, invoice_code, previous_claims)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)
      ON CONFLICT (serial_number) DO NOTHING
    `;
    for (const w of WARRANTY_RECORDS) {
      await pool.query(insertWarranty, [
        w.serialNumber,
        w.productName,
        w.category,
        w.brand,
        w.customerName,
        w.customerPhone,
        w.purchaseDate,
        w.warrantyMonths,
        w.expiryDate,
        w.invoiceCode,
        JSON.stringify(w.previousClaims),
      ]);
    }
  }

  const ticketCountRes = await pool.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM tickets"
  );
  if (Number(ticketCountRes.rows[0]?.count ?? 0) === 0) {
    const insertTicket = `
      INSERT INTO tickets
        (id, ticket_code, created_at, updated_at, customer_name, customer_phone, device_model, serial_number, warranty_status, symptom_id, symptom_label, issue_description, accessories, priority, status, technician_name, technician_notes, estimated_cost, checklist)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19::jsonb)
      ON CONFLICT (id) DO NOTHING
    `;
    const insertLog = `
      INSERT INTO ticket_logs (ticket_id, actor, action, detail, created_at)
      VALUES ($1, $2, $3, $4, $5)
    `;

    for (const tk of INITIAL_TICKETS) {
      await pool.query(insertTicket, [
        tk.id,
        tk.ticketCode,
        tk.createdAt,
        tk.updatedAt,
        tk.customerName,
        tk.customerPhone,
        tk.deviceModel,
        tk.serialNumber,
        tk.warrantyStatus,
        tk.symptomId,
        tk.symptomLabel,
        tk.issueDescription,
        tk.accessories,
        tk.priority,
        tk.status,
        tk.technicianName,
        tk.technicianNotes,
        tk.estimatedCost,
        JSON.stringify(tk.checklist),
      ]);

      await pool.query(insertLog, [
        tk.id,
        tk.technicianName,
        "Tiếp nhận phiếu",
        `Tạo phiếu ${tk.ticketCode} cho thiết bị ${tk.deviceModel}.`,
        tk.createdAt,
      ]);
    }
  }
}

export async function ensureDbReady(): Promise<Pool> {
  const pool = getPool();
  if (!dbReadyPromise) {
    dbReadyPromise = (async () => {
      await pool.query(SCHEMA_SQL);
      await seedDatabaseIfEmpty(pool);
    })().catch((err) => {
      dbReadyPromise = undefined;
      throw err;
    });
  }
  await dbReadyPromise;
  return pool;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
) {
  const pool = await ensureDbReady();
  return pool.query<T>(text, params);
}

interface DbComponentRow {
  id: string;
  category: ComponentCategory;
  name: string;
  brand: string;
  price: number;
  warranty_months: number;
  stock_qty: number;
  specs: Record<string, unknown>;
}

export async function loadHardwareCatalogFromDb(): Promise<HardwareCatalog> {
  const res = await dbQuery<DbComponentRow>(
    `SELECT id, category, name, brand, price, warranty_months, stock_qty, specs
     FROM hardware_components
     ORDER BY category ASC, price ASC`
  );

  const cpus: CpuItem[] = [];
  const mainboards: MainboardItem[] = [];
  const rams: RamItem[] = [];
  const gpus: GpuItem[] = [];
  const storages: StorageItem[] = [];
  const psus: PsuItem[] = [];
  const cases: CaseItem[] = [];
  const allRecords: HardwareComponentRecord[] = [];

  for (const row of res.rows) {
    const specs = row.specs ?? {};
    allRecords.push({
      id: row.id,
      category: row.category,
      name: row.name,
      brand: row.brand,
      price: Number(row.price),
      warrantyMonths: Number(row.warranty_months),
      stockQty: Number(row.stock_qty),
      specs,
    });

    if (row.category === "cpu") {
      cpus.push({
        id: row.id,
        name: row.name,
        brand: (row.brand === "AMD" ? "AMD" : "Intel") as "Intel" | "AMD",
        socket: String(specs.socket ?? "LGA1700") as SocketType,
        generation: Number(specs.generation ?? 12),
        cores: String(specs.cores ?? "4 nhân / 8 luồng"),
        tdp: Number(specs.tdp ?? 65),
        hasIntegratedGpu: Boolean(specs.hasIntegratedGpu),
        tier: Number(specs.tier ?? 5),
        price: Number(row.price),
        warrantyMonths: Number(row.warranty_months),
        stockQty: Number(row.stock_qty),
      });
    } else if (row.category === "mainboard") {
      mainboards.push({
        id: row.id,
        name: row.name,
        brand: row.brand,
        chipset: String(specs.chipset ?? "B760"),
        socket: String(specs.socket ?? "LGA1700") as SocketType,
        ramType: String(specs.ramType ?? "DDR4") as RamType,
        ramSlots: Number(specs.ramSlots ?? 4),
        maxRamSpeed: Number(specs.maxRamSpeed ?? 3200),
        formFactor: String(specs.formFactor ?? "mATX") as FormFactor,
        biosWarningGenerations: Array.isArray(specs.biosWarningGenerations)
          ? specs.biosWarningGenerations.map(Number)
          : [],
        vrmTier: (specs.vrmTier === "high" || specs.vrmTier === "mid"
          ? specs.vrmTier
          : "entry") as "entry" | "mid" | "high",
        price: Number(row.price),
        warrantyMonths: Number(row.warranty_months),
        stockQty: Number(row.stock_qty),
      });
    } else if (row.category === "ram") {
      rams.push({
        id: row.id,
        name: row.name,
        brand: row.brand,
        type: String(specs.type ?? "DDR4") as RamType,
        capacityGb: Number(specs.capacityGb ?? 16),
        sticks: Number(specs.sticks ?? 2),
        speedMhz: Number(specs.speedMhz ?? 3200),
        price: Number(row.price),
        warrantyMonths: Number(row.warranty_months),
        stockQty: Number(row.stock_qty),
      });
    } else if (row.category === "gpu") {
      gpus.push({
        id: row.id,
        name: row.name,
        brand: row.brand,
        vramGb: Number(specs.vramGb ?? 0),
        tdp: Number(specs.tdp ?? 0),
        lengthMm: Number(specs.lengthMm ?? 0),
        tier: Number(specs.tier ?? 0),
        price: Number(row.price),
        warrantyMonths: Number(row.warranty_months),
        stockQty: Number(row.stock_qty),
      });
    } else if (row.category === "storage") {
      storages.push({
        id: row.id,
        name: row.name,
        brand: row.brand,
        interfaceType: String(
          specs.interfaceType ?? "NVMe PCIe Gen4"
        ) as StorageItem["interfaceType"],
        capacityGb: Number(specs.capacityGb ?? 500),
        price: Number(row.price),
        warrantyMonths: Number(row.warranty_months),
        stockQty: Number(row.stock_qty),
      });
    } else if (row.category === "psu") {
      psus.push({
        id: row.id,
        name: row.name,
        brand: row.brand,
        wattage: Number(specs.wattage ?? 550),
        efficiency: String(specs.efficiency ?? "80 Plus Bronze"),
        price: Number(row.price),
        warrantyMonths: Number(row.warranty_months),
        stockQty: Number(row.stock_qty),
      });
    } else if (row.category === "case") {
      cases.push({
        id: row.id,
        name: row.name,
        brand: row.brand,
        supportedFormFactors: Array.isArray(specs.supportedFormFactors)
          ? (specs.supportedFormFactors as FormFactor[])
          : ["mATX", "ITX"],
        maxGpuLengthMm: Number(specs.maxGpuLengthMm ?? 300),
        price: Number(row.price),
        warrantyMonths: Number(row.warranty_months),
        stockQty: Number(row.stock_qty),
      });
    }
  }

  return {
    cpus,
    mainboards,
    rams,
    gpus,
    storages,
    psus,
    cases,
    presets: BUILD_PRESETS,
    allRecords,
  };
}
