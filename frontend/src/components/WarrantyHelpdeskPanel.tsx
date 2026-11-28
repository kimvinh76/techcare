"use client";

import { useState } from "react";
import {
  CheckSquare,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  FilePlus2,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { SYMPTOM_TEMPLATES } from "@/data/warranty";
import { apiUrl } from "@/lib/api";
import { formatDateTimeVi, formatDateVi, formatVnd } from "@/lib/format";
import type {
  HelpdeskTicket,
  TicketPriority,
  TicketStatus,
  WarrantyLookupResult,
  WarrantyStatus,
} from "@/types/techcare";

interface WarrantyHelpdeskPanelProps {
  tickets: HelpdeskTicket[];
  warrantySamples: WarrantyLookupResult[];
  onRefreshTickets: () => Promise<void>;
  onPrintTicket: (ticket: HelpdeskTicket) => void;
}

const STATUS_META: Record<
  TicketStatus,
  { label: string; badgeClass: string }
> = {
  received: {
    label: "Tiếp nhận",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
  },
  diagnosing: {
    label: "Đang kiểm tra",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  waiting_parts: {
    label: "Chờ linh kiện",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  completed: {
    label: "Hoàn tất",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: "Thấp",
  medium: "Trung bình",
  high: "Cao",
  critical: "Khẩn cấp",
};

const WARRANTY_META: Record<
  WarrantyStatus | "unknown",
  { label: string; className: string }
> = {
  active: {
    label: "Còn bảo hành",
    className: "bg-emerald-100 text-emerald-800",
  },
  expiring_soon: {
    label: "Sắp hết hạn",
    className: "bg-amber-100 text-amber-800",
  },
  expired: {
    label: "Hết hạn bảo hành",
    className: "bg-red-100 text-red-700",
  },
  unknown: {
    label: "Ngoài hệ thống",
    className: "bg-slate-100 text-slate-700",
  },
};

export function WarrantyHelpdeskPanel({
  tickets,
  warrantySamples,
  onRefreshTickets,
  onPrintTicket,
}: WarrantyHelpdeskPanelProps) {
  const [serialQuery, setSerialQuery] = useState<string>("");
  const [lookupResult, setLookupResult] = useState<WarrantyLookupResult | null>(
    null
  );
  const [lookupError, setLookupError] = useState<string>("");
  const [isLookingUp, setIsLookingUp] = useState<boolean>(false);

  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [deviceModel, setDeviceModel] = useState<string>("");
  const [serialNumber, setSerialNumber] = useState<string>("");
  const [warrantyStatus, setWarrantyStatus] = useState<
    WarrantyStatus | "unknown"
  >("unknown");
  const [symptomId, setSymptomId] = useState<string>(SYMPTOM_TEMPLATES[0].id);
  const [priority, setPriority] = useState<TicketPriority>("high");
  const [accessories, setAccessories] = useState<string>("");
  const [issueDescription, setIssueDescription] = useState<string>("");
  const [estimatedCost, setEstimatedCost] = useState<string>("0");
  const [technicianName, setTechnicianName] =
    useState<string>("Trương Kim Vinh");
  const [diagnosticSummary, setDiagnosticSummary] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [formSuccess, setFormSuccess] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    tickets[0]?.id ?? ""
  );
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [costDrafts, setCostDrafts] = useState<Record<string, string>>({});
  const [isUpdatingTicket, setIsUpdatingTicket] = useState<boolean>(false);
  const [copiedCommandId, setCopiedCommandId] = useState<string>("");

  const filteredTickets = tickets.filter((ticket) => {
    if (statusFilter !== "all" && ticket.status !== statusFilter) {
      return false;
    }
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      const hay = [
        ticket.ticketCode,
        ticket.customerName,
        ticket.customerPhone,
        ticket.serialNumber,
        ticket.deviceModel,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    }
    return true;
  });

  const activeTicket =
    tickets.find((t) => t.id === selectedTicketId) ??
    filteredTickets[0] ??
    tickets[0] ??
    null;

  const activeNoteDraft = activeTicket
    ? (noteDrafts[activeTicket.id] ?? activeTicket.technicianNotes)
    : "";

  const activeCostDraft = activeTicket
    ? (costDrafts[activeTicket.id] ?? String(activeTicket.estimatedCost ?? 0))
    : "0";

  const selectedSymptom =
    SYMPTOM_TEMPLATES.find((s) => s.id === symptomId) ?? SYMPTOM_TEMPLATES[0];

  async function runWarrantyLookup(targetSerial?: string) {
    const query = (targetSerial ?? serialQuery).trim();
    if (!query) {
      setLookupError("Vui lòng nhập mã Serial cần tra cứu.");
      setLookupResult(null);
      return;
    }

    setSerialQuery(query);
    setLookupError("");
    setIsLookingUp(true);

    try {
      const res = await fetch(
        apiUrl(`/api/warranty?serial=${encodeURIComponent(query)}`)
      );
      const data = await res.json();
      if (!res.ok) {
        setLookupResult(null);
        setLookupError(data.error ?? "Không tìm thấy mã Serial.");
        return;
      }
      setLookupResult(data as WarrantyLookupResult);
    } catch {
      setLookupError("Lỗi kết nối máy chủ khi tra cứu bảo hành.");
    } finally {
      setIsLookingUp(false);
    }
  }

  function fillFormFromWarranty(result: WarrantyLookupResult) {
    setCustomerName(result.record.customerName);
    setCustomerPhone(result.record.customerPhone);
    setDeviceModel(result.record.productName);
    setSerialNumber(result.record.serialNumber);
    setWarrantyStatus(result.status);
    setEstimatedCost(result.status === "expired" ? "250000" : "0");
    setFormSuccess(
      `Đã điền thông tin từ hồ sơ bảo hành ${result.record.serialNumber}.`
    );
  }

  async function handleImportDiagnosticFile(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        hostname?: string;
        osVersion?: string;
        cpuModel?: string;
        ramTotalGb?: number;
        ramUsedPercent?: number;
        network?: { internetPingMs?: number | null };
      };
      if (!parsed.hostname || !parsed.cpuModel) {
        setFormError("Tệp JSON không đúng định dạng của techcare-diag.ps1.");
        return;
      }
      setDeviceModel(`${parsed.hostname} — ${parsed.cpuModel}`);
      const summary = `OS: ${parsed.osVersion ?? "Windows"} | RAM: ${parsed.ramTotalGb ?? "?"}GB (${parsed.ramUsedPercent ?? "?"}% đang dùng) | Ping Internet: ${parsed.network?.internetPingMs ?? "Mất kết nối"}ms`;
      setDiagnosticSummary(summary);
      setFormError("");
      setFormSuccess("Đã nhập thông số phần cứng từ tệp chẩn đoán máy khách.");
    } catch {
      setFormError("Không thể đọc tệp JSON chẩn đoán.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");
    setIsSubmitting(true);

    try {
      const res = await fetch(apiUrl("/api/tickets"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          deviceModel,
          serialNumber,
          warrantyStatus,
          symptomId,
          priority,
          accessories,
          issueDescription,
          estimatedCost: Number(estimatedCost) || 0,
          technicianName,
          diagnosticSummary: diagnosticSummary || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Không thể tạo phiếu tiếp nhận.");
        return;
      }

      const created = data.ticket as HelpdeskTicket;
      await onRefreshTickets();
      setSelectedTicketId(created.id);
      setFormSuccess(
        `Đã lưu phiếu bảo hành ${created.ticketCode} vào PostgreSQL.`
      );
      setCustomerName("");
      setCustomerPhone("");
      setDeviceModel("");
      setSerialNumber("");
      setWarrantyStatus("unknown");
      setAccessories("");
      setIssueDescription("");
      setEstimatedCost("0");
      setDiagnosticSummary("");
    } catch {
      setFormError("Lỗi kết nối khi gửi phiếu tiếp nhận.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleChecklistStep(
    ticket: HelpdeskTicket,
    stepId: string
  ) {
    setIsUpdatingTicket(true);
    try {
      const updatedChecklist = ticket.checklist.map((step) => ({
        id: step.id,
        completed: step.id === stepId ? !step.completed : step.completed,
      }));
      const res = await fetch(apiUrl(`/api/tickets/${ticket.id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checklist: updatedChecklist }),
      });
      if (res.ok) {
        await onRefreshTickets();
      }
    } finally {
      setIsUpdatingTicket(false);
    }
  }

  async function handleUpdateTicketStatus(
    ticket: HelpdeskTicket,
    nextStatus: TicketStatus
  ) {
    setIsUpdatingTicket(true);
    try {
      const res = await fetch(apiUrl(`/api/tickets/${ticket.id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await onRefreshTickets();
      }
    } finally {
      setIsUpdatingTicket(false);
    }
  }

  async function handleSaveNotesAndCost(ticket: HelpdeskTicket) {
    setIsUpdatingTicket(true);
    try {
      const noteToSave = noteDrafts[ticket.id] ?? ticket.technicianNotes;
      const costToSave = Number(costDrafts[ticket.id] ?? ticket.estimatedCost);
      const res = await fetch(apiUrl(`/api/tickets/${ticket.id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          technicianNotes: noteToSave,
          estimatedCost: Number.isNaN(costToSave) ? 0 : costToSave,
        }),
      });
      if (res.ok) {
        await onRefreshTickets();
      }
    } finally {
      setIsUpdatingTicket(false);
    }
  }

  async function handleDeleteTicket(ticket: HelpdeskTicket) {
    setIsUpdatingTicket(true);
    try {
      const res = await fetch(apiUrl(`/api/tickets/${ticket.id}`), {
        method: "DELETE",
      });
      if (res.ok) {
        await onRefreshTickets();
        setSelectedTicketId("");
      }
    } finally {
      setIsUpdatingTicket(false);
    }
  }

  function handleCopyCommand(stepId: string, command: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(command).catch(() => {});
      setCopiedCommandId(stepId);
      setTimeout(() => setCopiedCommandId(""), 1500);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Serial Lookup */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Search className="h-4 w-4 text-blue-700" />
            Tra cứu Bảo hành theo Mã Serial
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Truy vấn trực tiếp bảng hồ sơ bảo hành trong PostgreSQL theo mã
            Serial sản phẩm.
          </p>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={serialQuery}
              onChange={(e) => setSerialQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  runWarrantyLookup();
                }
              }}
              placeholder="Ví dụ: TC-VGA-2025-8841"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="button"
              onClick={() => runWarrantyLookup()}
              disabled={isLookingUp}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {isLookingUp ? "Đang tra..." : "Tra cứu"}
            </button>
          </div>

          <div className="mt-3">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Mã Serial có sẵn trong cơ sở dữ liệu
            </div>
            <div className="flex flex-wrap gap-1.5">
              {warrantySamples.slice(0, 4).map(({ record }) => (
                <button
                  key={record.serialNumber}
                  type="button"
                  onClick={() => runWarrantyLookup(record.serialNumber)}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
                >
                  {record.serialNumber}
                </button>
              ))}
            </div>
          </div>

          {lookupError ? (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {lookupError}
            </div>
          ) : null}

          {lookupResult ? (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] font-semibold text-blue-700">
                    {lookupResult.record.serialNumber}
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-slate-900">
                    {lookupResult.record.productName}
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${WARRANTY_META[lookupResult.status].className}`}
                >
                  {lookupResult.status === "expired" ? (
                    <ShieldAlert className="h-3 w-3" />
                  ) : (
                    <ShieldCheck className="h-3 w-3" />
                  )}
                  {WARRANTY_META[lookupResult.status].label}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-y-1.5 text-slate-700">
                <div>
                  <span className="text-slate-500">Khách hàng:</span>{" "}
                  <strong>{lookupResult.record.customerName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">SĐT:</span>{" "}
                  <strong>{lookupResult.record.customerPhone}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Ngày mua:</span>{" "}
                  {formatDateVi(lookupResult.record.purchaseDate)}
                </div>
                <div>
                  <span className="text-slate-500">Hạn bảo hành:</span>{" "}
                  <strong>{formatDateVi(lookupResult.record.expiryDate)}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">Thời hạn còn lại:</span>{" "}
                  <strong>
                    {lookupResult.remainingDays >= 0
                      ? `Còn ${lookupResult.remainingDays} ngày (${lookupResult.record.warrantyMonths} tháng)`
                      : `Đã quá hạn ${Math.abs(lookupResult.remainingDays)} ngày`}
                  </strong>
                </div>
              </div>

              {lookupResult.record.previousClaims.length > 0 ? (
                <div className="mt-3 border-t border-slate-200 pt-2.5">
                  <div className="font-semibold text-slate-800">
                    Lịch sử bảo hành trước đó:
                  </div>
                  {lookupResult.record.previousClaims.map((claim, idx) => (
                    <div
                      key={idx}
                      className="mt-1 text-[11.5px] text-slate-600"
                    >
                      {formatDateVi(claim.date)} — {claim.issue} (Xử lý:{" "}
                      {claim.resolution})
                    </div>
                  ))}
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => fillFormFromWarranty(lookupResult)}
                className="mt-3 w-full rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Điền thông tin này vào Phiếu tiếp nhận
              </button>
            </div>
          ) : null}
        </div>

        {/* Create Ticket Form */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FilePlus2 className="h-4 w-4 text-blue-700" />
                Tiếp nhận Bảo hành &amp; Tạo Phiếu Helpdesk
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Tự động sinh Checklist SOP theo triệu chứng lỗi và ghi nhận nhật
                ký xử lý vào cơ sở dữ liệu.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <a
                href="/scripts/techcare-diag.ps1"
                download
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                title="Tải script PowerShell thu thập nhanh cấu hình máy Windows"
              >
                <Download className="h-3 w-3" />
                Script kiểm tra máy (.ps1)
              </a>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100">
                <Upload className="h-3 w-3" />
                Nhập tệp .json
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportDiagnosticFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <form onSubmit={handleCreateTicket} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Họ tên khách hàng *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Số điện thoại *
                </label>
                <input
                  type="text"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0909xxxxxx"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Thiết bị / Linh kiện tiếp nhận *
                </label>
                <input
                  type="text"
                  required
                  value={deviceModel}
                  onChange={(e) => setDeviceModel(e.target.value)}
                  placeholder="PC Gaming / VGA RTX 4060 / Laptop Dell..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mã Serial (nếu có)
                </label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="TC-VGA-2025-8841"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nhóm triệu chứng lỗi (tự sinh Checklist SOP) *
                </label>
                <select
                  value={symptomId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSymptomId(nextId);
                    const tpl = SYMPTOM_TEMPLATES.find((s) => s.id === nextId);
                    if (tpl) setPriority(tpl.defaultPriority);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {SYMPTOM_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mức ưu tiên
                </label>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as TicketPriority)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="low">Thấp</option>
                  <option value="medium">Trung bình</option>
                  <option value="high">Cao</option>
                  <option value="critical">Khẩn cấp</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Mô tả chi tiết tình trạng lỗi *
              </label>
              <textarea
                rows={2}
                required
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder="Ghi nhận hiện tượng thực tế khách hàng gặp phải, tần suất xảy ra..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Phụ kiện bàn giao kèm
                </label>
                <input
                  type="text"
                  value={accessories}
                  onChange={(e) => setAccessories(e.target.value)}
                  placeholder="Dây nguồn, hộp sản phẩm..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Chi phí dự kiến (VND)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={estimatedCost}
                  onChange={(e) => setEstimatedCost(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kỹ thuật viên tiếp nhận
                </label>
                <input
                  type="text"
                  value={technicianName}
                  onChange={(e) => setTechnicianName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {diagnosticSummary ? (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-2.5 text-xs text-blue-900">
                <strong>Thông số máy nhập từ tệp chẩn đoán:</strong>{" "}
                {diagnosticSummary}
              </div>
            ) : null}

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="font-semibold text-slate-800">
                Checklist kỹ thuật sẽ tự động gán ({selectedSymptom.steps.length}{" "}
                bước):
              </div>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-[11.5px] text-slate-600">
                {selectedSymptom.steps.map((step) => (
                  <li key={step.id}>{step.title}</li>
                ))}
              </ol>
            </div>

            {formError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {formError}
              </div>
            ) : null}

            {formSuccess ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                {formSuccess}
              </div>
            ) : null}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {isSubmitting ? "Đang lưu vào DB..." : "Tạo phiếu tiếp nhận"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Row 2: Ticket Queue & Detail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Danh sách phiếu bảo hành ({filteredTickets.length})
          </h3>

          <div className="mt-3 space-y-2.5">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo mã phiếu, tên khách, SĐT, Serial..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {[
                { key: "all", label: "Tất cả" },
                { key: "received", label: "Tiếp nhận" },
                { key: "diagnosing", label: "Đang kiểm tra" },
                { key: "waiting_parts", label: "Chờ linh kiện" },
                { key: "completed", label: "Hoàn tất" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    statusFilter === tab.key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 max-h-[560px] space-y-2 overflow-y-auto pr-1">
            {filteredTickets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Không có phiếu bảo hành nào khớp bộ lọc hiện tại.
              </div>
            ) : (
              filteredTickets.map((ticket) => {
                const isSelected = activeTicket?.id === ticket.id;
                const doneCount = ticket.checklist.filter(
                  (c) => c.completed
                ).length;
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => setSelectedTicketId(ticket.id)}
                    className={`w-full rounded-lg border p-3 text-left transition ${
                      isSelected
                        ? "border-blue-600 bg-blue-50/60"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700">
                        {ticket.ticketCode}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10.5px] font-semibold ${STATUS_META[ticket.status].badgeClass}`}
                      >
                        {STATUS_META[ticket.status].label}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-bold text-slate-900">
                      {ticket.deviceModel}
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-slate-600">
                      {ticket.customerName} — {ticket.customerPhone}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        SOP: {doneCount}/{ticket.checklist.length} | Chi phí:{" "}
                        {ticket.estimatedCost > 0
                          ? formatVnd(ticket.estimatedCost)
                          : "Bảo hành"}
                      </span>
                      <span>{formatDateVi(ticket.createdAt)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          {!activeTicket ? (
            <div className="flex h-full items-center justify-center p-10 text-xs text-slate-500">
              Chọn một phiếu bảo hành ở danh sách bên trái để xử lý và in biên
              nhận.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-blue-700">
                      {activeTicket.ticketCode}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-semibold ${WARRANTY_META[activeTicket.warrantyStatus].className}`}
                    >
                      {WARRANTY_META[activeTicket.warrantyStatus].label}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      Ưu tiên: {PRIORITY_LABELS[activeTicket.priority]}
                    </span>
                  </div>
                  <h3 className="mt-1 text-base font-bold text-slate-900">
                    {activeTicket.deviceModel}
                  </h3>
                  <p className="text-xs text-slate-600">
                    Khách hàng: <strong>{activeTicket.customerName}</strong> (
                    {activeTicket.customerPhone}) | S/N:{" "}
                    <span className="font-mono">{activeTicket.serialNumber}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Tiếp nhận lúc {formatDateTimeVi(activeTicket.createdAt)} |
                    Kỹ thuật viên: {activeTicket.technicianName}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPrintTicket(activeTicket)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    In phiếu biên nhận PDF
                  </button>
                  <button
                    type="button"
                    disabled={isUpdatingTicket}
                    onClick={() => handleDeleteTicket(activeTicket)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                <span className="font-semibold text-slate-700">
                  Cập nhật trạng thái xử lý:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      "received",
                      "diagnosing",
                      "waiting_parts",
                      "completed",
                    ] as TicketStatus[]
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={isUpdatingTicket}
                      onClick={() => handleUpdateTicketStatus(activeTicket, st)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                        activeTicket.status === st
                          ? "border-blue-700 bg-blue-700 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {STATUS_META[st].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3 text-xs">
                <div className="font-semibold text-slate-800">
                  Triệu chứng: {activeTicket.symptomLabel}
                </div>
                <p className="mt-1 text-slate-700">
                  {activeTicket.issueDescription}
                </p>
                <p className="mt-1 text-[11.5px] text-slate-500">
                  Phụ kiện đi kèm: {activeTicket.accessories}
                </p>
                {activeTicket.diagnosticSummary ? (
                  <p className="mt-2 rounded bg-blue-50 p-2 text-[11.5px] text-blue-900">
                    <strong>Thông số máy đính kèm:</strong>{" "}
                    {activeTicket.diagnosticSummary}
                  </p>
                ) : null}
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-800">
                  <ClipboardCheck className="h-4 w-4 text-blue-700" />
                  Checklist chẩn đoán chuẩn (SOP)
                </h4>
                <div className="space-y-2">
                  {activeTicket.checklist.map((step) => (
                    <div
                      key={step.id}
                      className={`rounded-lg border p-3 text-xs transition ${
                        step.completed
                          ? "border-emerald-200 bg-emerald-50/50"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isUpdatingTicket}
                        onClick={() =>
                          handleToggleChecklistStep(activeTicket, step.id)
                        }
                        className="flex w-full items-start gap-2.5 text-left"
                      >
                        {step.completed ? (
                          <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        <div className="flex-1">
                          <div
                            className={`font-semibold ${
                              step.completed
                                ? "text-emerald-900 line-through"
                                : "text-slate-900"
                            }`}
                          >
                            {step.title}
                          </div>
                          <p className="mt-0.5 text-[11.5px] text-slate-600">
                            {step.detail}
                          </p>
                        </div>
                      </button>

                      {step.command ? (
                        <div className="mt-2 ml-6 flex items-center justify-between gap-2 rounded bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-100">
                          <code className="overflow-x-auto whitespace-nowrap">
                            {step.command}
                          </code>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyCommand(step.id, step.command!)
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded bg-slate-700 px-2 py-0.5 text-[10px] font-sans font-medium text-white hover:bg-slate-600"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedCommandId === step.id ? "Đã chép" : "Chép"}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-800">
                    Ghi chú kết luận kỹ thuật viên
                  </label>
                  <textarea
                    rows={3}
                    value={activeNoteDraft}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({
                        ...prev,
                        [activeTicket.id]: e.target.value,
                      }))
                    }
                    placeholder="Ghi nhận kết quả đo đạc, linh kiện đã thay thế hoặc phương án tư vấn..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-800">
                    Chi phí dự kiến (VND)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={activeCostDraft}
                    onChange={(e) =>
                      setCostDrafts((prev) => ({
                        ...prev,
                        [activeTicket.id]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isUpdatingTicket}
                    onClick={() => handleSaveNotesAndCost(activeTicket)}
                    className="mt-2.5 w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    Lưu cập nhật
                  </button>
                </div>
              </div>

              {/* Audit Logs from PostgreSQL */}
              {activeTicket.logs && activeTicket.logs.length > 0 ? (
                <div className="border-t border-slate-200 pt-3">
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-slate-500" />
                    Nhật ký xử lý (Audit Log)
                  </h4>
                  <div className="max-h-36 space-y-1.5 overflow-y-auto text-[11.5px]">
                    {activeTicket.logs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-start justify-between gap-2 rounded bg-slate-50 px-2.5 py-1.5"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">
                            {log.action}
                          </span>{" "}
                          <span className="text-slate-600">
                            — {log.detail}
                          </span>
                          <div className="text-[10.5px] text-slate-500">
                            Thực hiện bởi: {log.actor}
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-[10.5px] text-slate-500">
                          {formatDateTimeVi(log.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
