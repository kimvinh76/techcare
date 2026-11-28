import "dotenv/config";
import cors from "cors";
import express, { type Request, type Response } from "express";
import { evaluateBuildCompatibility } from "./compatibility";
import {
  DatabaseConfigError,
  dbQuery,
  isDatabaseConfigured,
  loadHardwareCatalogFromDb,
} from "./db";
import { SYMPTOM_TEMPLATES } from "./seed-data";
import type {
  BuildSelection,
  ChecklistStep,
  ComponentCategory,
  HelpdeskTicket,
  TicketLogItem,
  TicketPriority,
  TicketStatus,
  WarrantyRecord,
  WarrantyStatus,
} from "./types";

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const rawOrigins = (process.env.CORS_ORIGIN ?? "*").trim();
const allowedOrigins = rawOrigins
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || rawOrigins === "*" || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
  })
);
app.use(express.json());

function computeWarrantyStatus(record: WarrantyRecord): {
  status: WarrantyStatus;
  remainingDays: number;
} {
  const now = new Date();
  const expiry = new Date(`${record.expiryDate}T23:59:59`);
  const diffMs = expiry.getTime() - now.getTime();
  const remainingDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (remainingDays < 0) return { status: "expired", remainingDays };
  if (remainingDays <= 90) return { status: "expiring_soon", remainingDays };
  return { status: "active", remainingDays };
}

function handleError(res: Response, err: unknown, fallbackMessage: string) {
  const status = err instanceof DatabaseConfigError ? 503 : 500;
  res.status(status).json({
    error: err instanceof Error ? err.message : fallbackMessage,
  });
}

app.get("/", (_req: Request, res: Response) => {
  res.json({
    service: "TechCare Portal Backend API",
    runtime: "Node.js + Express + PostgreSQL",
    healthEndpoint: "/api/health",
  });
});

// 1. Health Check
app.get("/api/health", async (_req: Request, res: Response) => {
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      status: "unconfigured",
      service: "TechCare Backend API (Express)",
      database: "PostgreSQL (Chưa cấu hình DATABASE_URL)",
      timestamp: new Date().toISOString(),
    });
    return;
  }

  try {
    const [compRes, warRes, tkRes] = await Promise.all([
      dbQuery<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM hardware_components"
      ),
      dbQuery<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM warranty_records"
      ),
      dbQuery<{ count: string }>("SELECT COUNT(*)::text AS count FROM tickets"),
    ]);

    res.json({
      status: "ok",
      service: "TechCare Backend API (Express)",
      database: "PostgreSQL",
      timestamp: new Date().toISOString(),
      counts: {
        components: Number(compRes.rows[0]?.count ?? 0),
        warrantyRecords: Number(warRes.rows[0]?.count ?? 0),
        tickets: Number(tkRes.rows[0]?.count ?? 0),
      },
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Không thể kết nối cơ sở dữ liệu PostgreSQL.";
    res.status(503).json({
      status: "error",
      service: "TechCare Backend API (Express)",
      database: "PostgreSQL",
      error: message,
      timestamp: new Date().toISOString(),
    });
  }
});

// 2. Components Catalog & Inventory
const VALID_CATEGORIES: ComponentCategory[] = [
  "cpu",
  "mainboard",
  "ram",
  "gpu",
  "storage",
  "psu",
  "case",
];

app.get("/api/components", async (_req: Request, res: Response) => {
  try {
    const catalog = await loadHardwareCatalogFromDb();
    res.json(catalog);
  } catch (err) {
    handleError(res, err, "Không thể tải danh mục linh kiện.");
  }
});

app.post("/api/components", async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      category?: ComponentCategory;
      name?: string;
      brand?: string;
      price?: number;
      warrantyMonths?: number;
      stockQty?: number;
      specs?: Record<string, unknown>;
    };

    if (!body.category || !VALID_CATEGORIES.includes(body.category)) {
      res.status(400).json({ error: "Danh mục linh kiện không hợp lệ." });
      return;
    }

    if (!body.name?.trim() || !body.brand?.trim()) {
      res
        .status(400)
        .json({ error: "Vui lòng nhập đầy đủ tên linh kiện và hãng sản xuất." });
      return;
    }

    const price = Number(body.price ?? 0);
    const warrantyMonths = Number(body.warrantyMonths ?? 36);
    const stockQty = Number(body.stockQty ?? 0);

    if (
      Number.isNaN(price) ||
      price < 0 ||
      Number.isNaN(stockQty) ||
      stockQty < 0
    ) {
      res
        .status(400)
        .json({ error: "Giá bán và số lượng tồn kho phải là số không âm." });
      return;
    }

    const id = `${body.category}-${Date.now()}`;
    await dbQuery(
      `INSERT INTO hardware_components (id, category, name, brand, price, warranty_months, stock_qty, specs)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
      [
        id,
        body.category,
        body.name.trim(),
        body.brand.trim(),
        Math.round(price),
        Math.max(0, Math.round(warrantyMonths)),
        Math.round(stockQty),
        JSON.stringify(body.specs ?? {}),
      ]
    );

    const catalog = await loadHardwareCatalogFromDb();
    res.status(201).json({ id, catalog });
  } catch (err) {
    handleError(res, err, "Không thể thêm linh kiện vào kho.");
  }
});

app.patch("/api/components/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const body = req.body as {
      price?: number;
      stockQty?: number;
      warrantyMonths?: number;
      name?: string;
    };

    const fields: string[] = [];
    const values: unknown[] = [];

    if (body.price !== undefined) {
      const price = Number(body.price);
      if (Number.isNaN(price) || price < 0) {
        res.status(400).json({ error: "Giá bán không hợp lệ." });
        return;
      }
      values.push(Math.round(price));
      fields.push(`price = $${values.length}`);
    }

    if (body.stockQty !== undefined) {
      const stockQty = Number(body.stockQty);
      if (Number.isNaN(stockQty) || stockQty < 0) {
        res.status(400).json({ error: "Số lượng tồn kho không hợp lệ." });
        return;
      }
      values.push(Math.round(stockQty));
      fields.push(`stock_qty = $${values.length}`);
    }

    if (body.warrantyMonths !== undefined) {
      const warrantyMonths = Number(body.warrantyMonths);
      if (Number.isNaN(warrantyMonths) || warrantyMonths < 0) {
        res.status(400).json({ error: "Thời hạn bảo hành không hợp lệ." });
        return;
      }
      values.push(Math.round(warrantyMonths));
      fields.push(`warranty_months = $${values.length}`);
    }

    if (body.name !== undefined && body.name.trim()) {
      values.push(body.name.trim());
      fields.push(`name = $${values.length}`);
    }

    if (fields.length === 0) {
      res
        .status(400)
        .json({ error: "Không có trường dữ liệu nào cần cập nhật." });
      return;
    }

    fields.push("updated_at = NOW()");
    values.push(id);

    const result = await dbQuery(
      `UPDATE hardware_components SET ${fields.join(", ")} WHERE id = $${values.length} RETURNING id, name, price, stock_qty, warranty_months`,
      values
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: "Không tìm thấy linh kiện cần cập nhật." });
      return;
    }

    res.json({ component: result.rows[0] });
  } catch (err) {
    handleError(res, err, "Lỗi cập nhật linh kiện.");
  }
});

app.delete("/api/components/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await dbQuery(
      "DELETE FROM hardware_components WHERE id = $1",
      [id]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: "Không tìm thấy linh kiện cần xóa." });
      return;
    }
    res.json({ deleted: true, id });
  } catch (err) {
    handleError(res, err, "Lỗi xóa linh kiện.");
  }
});

// 3. PC Compatibility Check
app.post("/api/compatibility", async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<BuildSelection>;
    if (
      !body.cpuId ||
      !body.mainboardId ||
      !body.ramId ||
      !body.gpuId ||
      !body.storageId ||
      !body.psuId ||
      !body.caseId
    ) {
      res.status(400).json({
        error: "Thiếu thông tin linh kiện bắt buộc để kiểm tra tương thích.",
      });
      return;
    }

    const catalog = await loadHardwareCatalogFromDb();
    const report = evaluateBuildCompatibility(
      {
        cpuId: body.cpuId,
        mainboardId: body.mainboardId,
        ramId: body.ramId,
        gpuId: body.gpuId,
        storageId: body.storageId,
        psuId: body.psuId,
        caseId: body.caseId,
      },
      catalog
    );
    res.json(report);
  } catch (err) {
    handleError(res, err, "Lỗi kiểm tra tương thích cấu hình.");
  }
});

// 4. Warranty Lookup & Registration
interface DbWarrantyRow {
  serial_number: string;
  product_name: string;
  category: string;
  brand: string;
  customer_name: string;
  customer_phone: string;
  purchase_date: Date | string;
  warranty_months: number;
  expiry_date: Date | string;
  invoice_code: string;
  previous_claims: WarrantyRecord["previousClaims"];
}

function toIsoDate(val: Date | string): string {
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function mapWarrantyRow(row: DbWarrantyRow): WarrantyRecord {
  return {
    serialNumber: row.serial_number,
    productName: row.product_name,
    category: row.category,
    brand: row.brand,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    purchaseDate: toIsoDate(row.purchase_date),
    warrantyMonths: Number(row.warranty_months),
    expiryDate: toIsoDate(row.expiry_date),
    invoiceCode: row.invoice_code,
    previousClaims: Array.isArray(row.previous_claims) ? row.previous_claims : [],
  };
}

app.get("/api/warranty", async (req: Request, res: Response) => {
  try {
    const serialParam = String(req.query.serial ?? "").trim();

    if (!serialParam) {
      const result = await dbQuery<DbWarrantyRow>(
        "SELECT * FROM warranty_records ORDER BY purchase_date DESC"
      );
      const records = result.rows.map((row) => {
        const record = mapWarrantyRow(row);
        return { record, ...computeWarrantyStatus(record) };
      });
      res.json({ records });
      return;
    }

    const normalized = serialParam.toUpperCase();
    const result = await dbQuery<DbWarrantyRow>(
      "SELECT * FROM warranty_records WHERE UPPER(serial_number) = $1 LIMIT 1",
      [normalized]
    );

    if (result.rowCount === 0) {
      res.status(404).json({
        error: `Không tìm thấy thông tin bảo hành cho mã Serial "${normalized}".`,
      });
      return;
    }

    const record = mapWarrantyRow(result.rows[0]);
    res.json({ record, ...computeWarrantyStatus(record) });
  } catch (err) {
    handleError(res, err, "Lỗi truy vấn dữ liệu bảo hành.");
  }
});

app.post("/api/warranty", async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      serialNumber?: string;
      productName?: string;
      category?: string;
      brand?: string;
      customerName?: string;
      customerPhone?: string;
      purchaseDate?: string;
      warrantyMonths?: number;
      invoiceCode?: string;
    };

    if (
      !body.serialNumber?.trim() ||
      !body.productName?.trim() ||
      !body.customerName?.trim() ||
      !body.customerPhone?.trim() ||
      !body.purchaseDate?.trim()
    ) {
      res.status(400).json({
        error:
          "Vui lòng nhập đầy đủ mã Serial, tên sản phẩm, khách hàng, SĐT và ngày mua.",
      });
      return;
    }

    const serialNumber = body.serialNumber.trim().toUpperCase();
    const warrantyMonths = Math.max(1, Number(body.warrantyMonths ?? 36));
    const purchase = new Date(`${body.purchaseDate.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(purchase.getTime())) {
      res.status(400).json({ error: "Ngày mua không hợp lệ." });
      return;
    }

    const expiry = new Date(purchase);
    expiry.setUTCMonth(expiry.getUTCMonth() + warrantyMonths);
    const expiryDate = expiry.toISOString().slice(0, 10);
    const invoiceCode =
      body.invoiceCode?.trim() ||
      `HD-${body.purchaseDate.replaceAll("-", "")}-${Math.floor(100 + Math.random() * 900)}`;

    const result = await dbQuery<DbWarrantyRow>(
      `INSERT INTO warranty_records
        (serial_number, product_name, category, brand, customer_name, customer_phone, purchase_date, warranty_months, expiry_date, invoice_code, previous_claims)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, '[]'::jsonb)
       RETURNING *`,
      [
        serialNumber,
        body.productName.trim(),
        body.category?.trim() || "Linh kiện PC",
        body.brand?.trim() || "Chính hãng",
        body.customerName.trim(),
        body.customerPhone.trim(),
        body.purchaseDate.slice(0, 10),
        warrantyMonths,
        expiryDate,
        invoiceCode,
      ]
    );

    const record = mapWarrantyRow(result.rows[0]);
    res.status(201).json({ record, ...computeWarrantyStatus(record) });
  } catch (err) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      res.status(409).json({
        error: "Mã Serial này đã tồn tại trong hệ thống bảo hành.",
      });
      return;
    }
    handleError(res, err, "Không thể kích hoạt bảo hành mới.");
  }
});

// 5. Helpdesk Tickets CRUD + Audit Logs
interface DbTicketRow {
  id: string;
  ticket_code: string;
  created_at: Date | string;
  updated_at: Date | string;
  customer_name: string;
  customer_phone: string;
  device_model: string;
  serial_number: string;
  warranty_status: WarrantyStatus | "unknown";
  symptom_id: string;
  symptom_label: string;
  issue_description: string;
  accessories: string;
  priority: TicketPriority;
  status: TicketStatus;
  technician_name: string;
  technician_notes: string;
  estimated_cost: number;
  checklist: ChecklistStep[];
  diagnostic_summary: string | null;
}

interface DbLogRow {
  id: string | number;
  ticket_id: string;
  actor: string;
  action: string;
  detail: string;
  created_at: Date | string;
}

function mapTicketRow(row: DbTicketRow, logs: TicketLogItem[]): HelpdeskTicket {
  return {
    id: row.id,
    ticketCode: row.ticket_code,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    deviceModel: row.device_model,
    serialNumber: row.serial_number,
    warrantyStatus: row.warranty_status,
    symptomId: row.symptom_id,
    symptomLabel: row.symptom_label,
    issueDescription: row.issue_description,
    accessories: row.accessories,
    priority: row.priority,
    status: row.status,
    technicianName: row.technician_name,
    technicianNotes: row.technician_notes,
    estimatedCost: Number(row.estimated_cost ?? 0),
    checklist: Array.isArray(row.checklist) ? row.checklist : [],
    diagnosticSummary: row.diagnostic_summary ?? undefined,
    logs,
  };
}

app.get("/api/tickets", async (req: Request, res: Response) => {
  try {
    const statusParam = String(req.query.status ?? "").trim();
    const queryParam = String(req.query.query ?? "").trim();

    const [ticketsRes, logsRes] = await Promise.all([
      dbQuery<DbTicketRow>("SELECT * FROM tickets ORDER BY created_at DESC"),
      dbQuery<DbLogRow>(
        "SELECT id, ticket_id, actor, action, detail, created_at FROM ticket_logs ORDER BY created_at DESC"
      ),
    ]);

    const logsByTicket = new Map<string, TicketLogItem[]>();
    for (const log of logsRes.rows) {
      const list = logsByTicket.get(log.ticket_id) ?? [];
      list.push({
        id: Number(log.id),
        ticketId: log.ticket_id,
        actor: log.actor,
        action: log.action,
        detail: log.detail,
        createdAt: new Date(log.created_at).toISOString(),
      });
      logsByTicket.set(log.ticket_id, list);
    }

    const allTickets = ticketsRes.rows.map((row) =>
      mapTicketRow(row, logsByTicket.get(row.id) ?? [])
    );

    const filtered = allTickets.filter((ticket) => {
      if (statusParam && statusParam !== "all" && ticket.status !== statusParam) {
        return false;
      }
      if (queryParam) {
        const q = queryParam.toLowerCase();
        const hay = [
          ticket.ticketCode,
          ticket.customerName,
          ticket.customerPhone,
          ticket.serialNumber,
          ticket.deviceModel,
          ticket.symptomLabel,
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    const summary = {
      total: allTickets.length,
      received: allTickets.filter((t) => t.status === "received").length,
      diagnosing: allTickets.filter((t) => t.status === "diagnosing").length,
      waiting_parts: allTickets.filter((t) => t.status === "waiting_parts").length,
      completed: allTickets.filter((t) => t.status === "completed").length,
      totalEstimatedRevenue: allTickets.reduce(
        (sum, t) => sum + (t.estimatedCost || 0),
        0
      ),
    };

    res.json({
      tickets: filtered,
      summary,
      symptoms: SYMPTOM_TEMPLATES,
    });
  } catch (err) {
    handleError(res, err, "Không thể tải danh sách phiếu bảo hành.");
  }
});

app.post("/api/tickets", async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      customerName?: string;
      customerPhone?: string;
      deviceModel?: string;
      serialNumber?: string;
      warrantyStatus?: WarrantyStatus | "unknown";
      symptomId?: string;
      issueDescription?: string;
      accessories?: string;
      priority?: TicketPriority;
      technicianName?: string;
      estimatedCost?: number;
      diagnosticSummary?: string;
    };

    if (
      !body.customerName?.trim() ||
      !body.customerPhone?.trim() ||
      !body.deviceModel?.trim() ||
      !body.symptomId?.trim() ||
      !body.issueDescription?.trim()
    ) {
      res.status(400).json({
        error: "Vui lòng điền đầy đủ các trường thông tin bắt buộc (*).",
      });
      return;
    }

    const symptom =
      SYMPTOM_TEMPLATES.find((s) => s.id === body.symptomId) ??
      SYMPTOM_TEMPLATES[0];

    const countRes = await dbQuery<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM tickets"
    );
    const nextNum = Number(countRes.rows[0]?.count ?? 0) + 1;
    const year = new Date().getFullYear();
    const ticketCode = `TC-${year}-${String(nextNum).padStart(4, "0")}`;
    const id = `tk-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const technicianName = body.technicianName?.trim() || "Trương Kim Vinh";
    const warrantyStatus = body.warrantyStatus ?? "unknown";
    const estimatedCost = Math.max(0, Math.round(Number(body.estimatedCost ?? 0)));
    const checklist: ChecklistStep[] = symptom.steps.map((step) => ({
      ...step,
      completed: false,
    }));

    const insertRes = await dbQuery<DbTicketRow>(
      `INSERT INTO tickets
        (id, ticket_code, customer_name, customer_phone, device_model, serial_number, warranty_status, symptom_id, symptom_label, issue_description, accessories, priority, status, technician_name, technician_notes, estimated_cost, checklist, diagnostic_summary)
       VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'received', $13, '', $14, $15::jsonb, $16)
       RETURNING *`,
      [
        id,
        ticketCode,
        body.customerName.trim(),
        body.customerPhone.trim(),
        body.deviceModel.trim(),
        (body.serialNumber ?? "").trim().toUpperCase() || "KHONG-CO-SN",
        warrantyStatus,
        symptom.id,
        symptom.label,
        body.issueDescription.trim(),
        body.accessories?.trim() || "Không có phụ kiện đi kèm",
        body.priority ?? symptom.defaultPriority,
        technicianName,
        estimatedCost,
        JSON.stringify(checklist),
        body.diagnosticSummary?.trim() || null,
      ]
    );

    const logRes = await dbQuery<DbLogRow>(
      `INSERT INTO ticket_logs (ticket_id, actor, action, detail)
       VALUES ($1, $2, $3, $4)
       RETURNING id, ticket_id, actor, action, detail, created_at`,
      [
        id,
        technicianName,
        "Tiếp nhận phiếu",
        `Tạo phiếu ${ticketCode} cho thiết bị ${body.deviceModel.trim()} (${symptom.label}).`,
      ]
    );

    const createdLog: TicketLogItem = {
      id: Number(logRes.rows[0].id),
      ticketId: logRes.rows[0].ticket_id,
      actor: logRes.rows[0].actor,
      action: logRes.rows[0].action,
      detail: logRes.rows[0].detail,
      createdAt: new Date(logRes.rows[0].created_at).toISOString(),
    };

    res.status(201).json({ ticket: mapTicketRow(insertRes.rows[0], [createdLog]) });
  } catch (err) {
    handleError(res, err, "Không thể tạo phiếu bảo hành.");
  }
});

const VALID_STATUSES: TicketStatus[] = [
  "received",
  "diagnosing",
  "waiting_parts",
  "completed",
];

const STATUS_VI: Record<TicketStatus, string> = {
  received: "Tiếp nhận",
  diagnosing: "Đang kiểm tra",
  waiting_parts: "Chờ linh kiện",
  completed: "Hoàn tất",
};

const VALID_PRIORITIES: TicketPriority[] = [
  "low",
  "medium",
  "high",
  "critical",
];

app.patch("/api/tickets/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const body = req.body as {
      status?: TicketStatus;
      priority?: TicketPriority;
      technicianName?: string;
      technicianNotes?: string;
      estimatedCost?: number;
      checklist?: { id: string; completed: boolean }[];
    };

    if (body.status && !VALID_STATUSES.includes(body.status)) {
      res.status(400).json({ error: "Trạng thái phiếu không hợp lệ." });
      return;
    }

    if (body.priority && !VALID_PRIORITIES.includes(body.priority)) {
      res.status(400).json({ error: "Mức ưu tiên không hợp lệ." });
      return;
    }

    const existingRes = await dbQuery<{
      id: string;
      status: TicketStatus;
      technician_name: string;
      checklist: ChecklistStep[];
    }>(
      "SELECT id, status, technician_name, checklist FROM tickets WHERE id = $1 LIMIT 1",
      [id]
    );

    if (existingRes.rowCount === 0) {
      res.status(404).json({ error: "Không tìm thấy phiếu bảo hành." });
      return;
    }

    const current = existingRes.rows[0];
    const updates: string[] = [];
    const values: unknown[] = [];
    const logActions: { action: string; detail: string }[] = [];

    if (body.status && body.status !== current.status) {
      values.push(body.status);
      updates.push(`status = $${values.length}`);
      logActions.push({
        action: "Đổi trạng thái",
        detail: `Chuyển trạng thái từ "${STATUS_VI[current.status]}" sang "${STATUS_VI[body.status]}".`,
      });
    }

    if (body.priority) {
      values.push(body.priority);
      updates.push(`priority = $${values.length}`);
    }

    if (body.technicianName !== undefined && body.technicianName.trim()) {
      values.push(body.technicianName.trim());
      updates.push(`technician_name = $${values.length}`);
    }

    if (body.technicianNotes !== undefined) {
      values.push(body.technicianNotes);
      updates.push(`technician_notes = $${values.length}`);
      logActions.push({
        action: "Cập nhật ghi chú kỹ thuật",
        detail: body.technicianNotes.trim()
          ? body.technicianNotes.trim().slice(0, 140)
          : "Đã xóa ghi chú kỹ thuật.",
      });
    }

    if (body.estimatedCost !== undefined) {
      const cost = Math.max(0, Math.round(Number(body.estimatedCost)));
      values.push(cost);
      updates.push(`estimated_cost = $${values.length}`);
      logActions.push({
        action: "Cập nhật chi phí dự kiến",
        detail: `Cập nhật chi phí sửa chữa dự kiến: ${cost.toLocaleString("vi-VN")} VND.`,
      });
    }

    if (body.checklist) {
      const nextChecklist = (current.checklist ?? []).map((step) => {
        const match = body.checklist?.find((item) => item.id === step.id);
        return match ? { ...step, completed: Boolean(match.completed) } : step;
      });
      const doneCount = nextChecklist.filter((s) => s.completed).length;
      values.push(JSON.stringify(nextChecklist));
      updates.push(`checklist = $${values.length}::jsonb`);
      logActions.push({
        action: "Cập nhật Checklist SOP",
        detail: `Hoàn thành ${doneCount}/${nextChecklist.length} bước kiểm tra tiêu chuẩn.`,
      });
    }

    if (updates.length === 0) {
      res.json({ updated: false });
      return;
    }

    updates.push("updated_at = NOW()");
    values.push(id);

    await dbQuery(
      `UPDATE tickets SET ${updates.join(", ")} WHERE id = $${values.length}`,
      values
    );

    const actor = body.technicianName?.trim() || current.technician_name;
    for (const item of logActions) {
      await dbQuery(
        `INSERT INTO ticket_logs (ticket_id, actor, action, detail) VALUES ($1, $2, $3, $4)`,
        [id, actor, item.action, item.detail]
      );
    }

    res.json({ updated: true, id });
  } catch (err) {
    handleError(res, err, "Lỗi cập nhật phiếu.");
  }
});

app.delete("/api/tickets/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await dbQuery("DELETE FROM tickets WHERE id = $1", [id]);
    if (result.rowCount === 0) {
      res.status(404).json({ error: "Không tìm thấy phiếu bảo hành để xóa." });
      return;
    }
    res.json({ deleted: true, id });
  } catch (err) {
    handleError(res, err, "Lỗi xóa phiếu bảo hành.");
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `[TechCare Backend] Listening on http://0.0.0.0:${PORT} (CORS: ${rawOrigins})`
  );
});
