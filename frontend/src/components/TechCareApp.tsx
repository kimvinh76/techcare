"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Cpu,
  Database,
  LayoutDashboard,
  Package,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { InventoryAdminPanel } from "@/components/InventoryAdminPanel";
import { PcBuilderPanel } from "@/components/PcBuilderPanel";
import { PrintDocument } from "@/components/PrintDocument";
import { WarrantyHelpdeskPanel } from "@/components/WarrantyHelpdeskPanel";
import { apiUrl } from "@/lib/api";
import { formatDateTimeVi, formatVnd } from "@/lib/format";
import type {
  CompatibilityReport,
  HardwareCatalog,
  HelpdeskTicket,
  WarrantyLookupResult,
} from "@/types/techcare";

type ActiveTab = "overview" | "builder" | "warranty" | "inventory";

interface TicketSummary {
  total: number;
  received: number;
  diagnosing: number;
  waiting_parts: number;
  completed: number;
  totalEstimatedRevenue: number;
}

interface HealthInfo {
  status: string;
  database?: string;
  error?: string;
}

const STATUS_LABEL_MAP: Record<HelpdeskTicket["status"], string> = {
  received: "Tiếp nhận",
  diagnosing: "Đang kiểm tra",
  waiting_parts: "Chờ linh kiện",
  completed: "Hoàn tất",
};

export function TechCareApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [catalog, setCatalog] = useState<HardwareCatalog | null>(null);
  const [tickets, setTickets] = useState<HelpdeskTicket[]>([]);
  const [warrantyRecords, setWarrantyRecords] = useState<
    WarrantyLookupResult[]
  >([]);
  const [summary, setSummary] = useState<TicketSummary>({
    total: 0,
    received: 0,
    diagnosing: 0,
    waiting_parts: 0,
    completed: 0,
    totalEstimatedRevenue: 0,
  });
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [dbError, setDbError] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [printMode, setPrintMode] = useState<"ticket" | "quote" | null>(null);
  const [printTicket, setPrintTicket] = useState<HelpdeskTicket | null>(null);
  const [printQuote, setPrintQuote] = useState<CompatibilityReport | null>(
    null
  );

  const loadAllData = useCallback(async () => {
    try {
      const [healthRes, compRes, tkRes, warRes] = await Promise.all([
        fetch(apiUrl("/api/health")),
        fetch(apiUrl("/api/components")),
        fetch(apiUrl("/api/tickets")),
        fetch(apiUrl("/api/warranty")),
      ]);

      const healthData = (await healthRes.json()) as HealthInfo;
      setHealth(healthData);

      if (!healthRes.ok || healthData.status !== "ok") {
        setDbError(
          healthData.error ??
            "Chưa kết nối được PostgreSQL. Vui lòng cấu hình biến môi trường DATABASE_URL."
        );
        return;
      }

      setDbError("");

      if (compRes.ok) {
        const compData = (await compRes.json()) as HardwareCatalog;
        setCatalog(compData);
      }
      if (tkRes.ok) {
        const tkData = await tkRes.json();
        setTickets(tkData.tickets ?? []);
        if (tkData.summary) setSummary(tkData.summary);
      }
      if (warRes.ok) {
        const warData = await warRes.json();
        setWarrantyRecords(warData.records ?? []);
      }
    } catch {
      setDbError("Không thể kết nối tới Backend API.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!active) return;
      await loadAllData();
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadAllData]);

  function handlePrintTicket(ticket: HelpdeskTicket) {
    setPrintMode("ticket");
    setPrintTicket(ticket);
    setPrintQuote(null);
    setTimeout(() => {
      window.print();
    }, 80);
  }

  function handlePrintQuote(report: CompatibilityReport) {
    setPrintMode("quote");
    setPrintQuote(report);
    setPrintTicket(null);
    setTimeout(() => {
      window.print();
    }, 80);
  }

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "overview", label: "Tổng quan", icon: LayoutDashboard },
    { id: "builder", label: "Kiểm tra cấu hình PC", icon: Cpu },
    { id: "warranty", label: "Bảo hành & Helpdesk", icon: ShieldCheck },
    { id: "inventory", label: "Kho linh kiện & Bảo hành", icon: Package },
  ];

  return (
    <>
      <div className="no-print flex min-h-screen flex-col bg-slate-50">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
                <Wrench className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight text-slate-900">
                  TechCare Portal
                </h1>
                <p className="text-[11.5px] text-slate-500">
                  Hệ thống Quản lý Bảo hành, Kho Linh kiện &amp; Kiểm tra Cấu
                  hình PC
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                  health?.status === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                <Database className="h-3.5 w-3.5" />
                {health?.status === "ok"
                  ? "PostgreSQL Đã kết nối"
                  : "Chưa kết nối PostgreSQL"}
              </span>
            </div>
          </div>

          <div className="border-t border-slate-100 bg-slate-50/70">
            <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                      isActive
                        ? "border-blue-700 text-blue-700"
                        : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {dbError ? (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div>
                  <div className="font-bold">
                    Không thể kết nối cơ sở dữ liệu PostgreSQL
                  </div>
                  <p className="mt-1">{dbError}</p>
                  <p className="mt-1.5 text-slate-700">
                    Hướng dẫn khắc phục nhanh: khởi chạy Backend Node.js tại cổng{" "}
                    <code>4000</code> (hoặc trỏ biến{" "}
                    <code>NEXT_PUBLIC_API_URL</code> tới Render), đồng thời cấu
                    hình <code>DATABASE_URL</code> cho Backend.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === "overview" ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <KpiCard
                  label="Tổng phiếu bảo hành"
                  value={String(summary.total)}
                  sub={`${summary.received} mới tiếp nhận, ${summary.diagnosing + summary.waiting_parts} đang xử lý`}
                />
                <KpiCard
                  label="Phiếu đã hoàn tất"
                  value={String(summary.completed)}
                  sub="Sẵn sàng bàn giao khách hàng"
                  accent="text-emerald-700"
                />
                <KpiCard
                  label="Linh kiện & Hồ sơ BH"
                  value={`${catalog?.allRecords.length ?? 0} / ${warrantyRecords.length}`}
                  sub="Mã linh kiện trong kho / Serial đã kích hoạt"
                  accent="text-blue-700"
                />
                <KpiCard
                  label="Chi phí dịch vụ dự kiến"
                  value={formatVnd(summary.totalEstimatedRevenue)}
                  sub="Tổng thu dự kiến từ các ca ngoài bảo hành"
                  accent="text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Cpu className="h-4 w-4 text-blue-700" />
                    Kiểm tra cấu hình &amp; Báo giá PC
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Lấy danh mục và tồn kho từ PostgreSQL; đối chiếu Socket,
                    RAM, BIOS, nguồn PSU, kích thước vỏ Case và in báo giá A4.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("builder")}
                    className="mt-4 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    Mở công cụ kiểm tra PC
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ShieldCheck className="h-4 w-4 text-blue-700" />
                    Tra cứu Serial &amp; Tiếp nhận Ticket
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Tra cứu thời hạn bảo hành, tạo phiếu sửa chữa kèm Checklist
                    SOP, lưu lịch sử xử lý (Audit Log) và in biên nhận PDF.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("warranty")}
                    className="mt-4 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Mở quản lý bảo hành
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Package className="h-4 w-4 text-blue-700" />
                    Quản trị Kho linh kiện &amp; Kích hoạt BH
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Cập nhật giá bán, số lượng tồn kho linh kiện và kích hoạt
                    bảo hành theo mã Serial ngay khi xuất bán.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("inventory")}
                    className="mt-4 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Mở quản trị kho &amp; Serial
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                    Phiếu bảo hành gần đây
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab("warranty")}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Xem và xử lý tất cả
                  </button>
                </div>

                {isLoading ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Đang tải dữ liệu từ PostgreSQL...
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-semibold">Mã phiếu</th>
                          <th className="py-2 pr-3 font-semibold">Khách hàng</th>
                          <th className="py-2 pr-3 font-semibold">
                            Thiết bị / Serial
                          </th>
                          <th className="py-2 pr-3 font-semibold">Triệu chứng</th>
                          <th className="py-2 pr-3 font-semibold">Trạng thái</th>
                          <th className="py-2 text-right font-semibold">
                            Thời gian
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tickets.slice(0, 6).map((tk) => (
                          <tr
                            key={tk.id}
                            className="cursor-pointer hover:bg-slate-50"
                            onClick={() => setActiveTab("warranty")}
                          >
                            <td className="py-2.5 pr-3 font-mono font-semibold text-blue-700">
                              {tk.ticketCode}
                            </td>
                            <td className="py-2.5 pr-3">
                              <div className="font-semibold text-slate-900">
                                {tk.customerName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {tk.customerPhone}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-slate-900">
                                {tk.deviceModel}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {tk.serialNumber}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 text-slate-700">
                              {tk.symptomLabel}
                            </td>
                            <td className="py-2.5 pr-3">
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                {STATUS_LABEL_MAP[tk.status]}
                              </span>
                            </td>
                            <td className="py-2.5 text-right text-slate-500">
                              {formatDateTimeVi(tk.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {activeTab === "builder" ? (
            <PcBuilderPanel catalog={catalog} onPrintQuote={handlePrintQuote} />
          ) : null}

          {activeTab === "warranty" ? (
            <WarrantyHelpdeskPanel
              tickets={tickets}
              warrantySamples={warrantyRecords}
              onRefreshTickets={loadAllData}
              onPrintTicket={handlePrintTicket}
            />
          ) : null}

          {activeTab === "inventory" ? (
            <InventoryAdminPanel
              catalog={catalog}
              warrantyRecords={warrantyRecords}
              onRefreshAll={loadAllData}
            />
          ) : null}
        </main>

        <footer className="border-t border-slate-200 bg-white py-3 text-center text-[11.5px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Activity className="h-3.5 w-3.5 text-blue-700" />
            TechCare Portal — PostgreSQL Backend | API Health:
          </span>{" "}
          <a
            href={apiUrl("/api/health")}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-blue-700 hover:underline"
          >
            /api/health
          </a>
        </footer>
      </div>

      <PrintDocument mode={printMode} ticket={printTicket} quote={printQuote} />
    </>
  );
}

interface KpiCardProps {
  label: string;
  value: string;
  sub: string;
  accent?: string;
}

function KpiCard({
  label,
  value,
  sub,
  accent = "text-slate-900",
}: KpiCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className={`mt-1.5 font-mono text-2xl font-bold ${accent}`}>
        {value}
      </div>
      <div className="mt-1 text-[11.5px] text-slate-500">{sub}</div>
    </div>
  );
}
