"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Gauge,
  Info,
  Printer,
  RotateCcw,
  Zap,
} from "lucide-react";
import { apiUrl } from "@/lib/api";
import { evaluateBuildCompatibility } from "@/lib/compatibility";
import { formatVnd } from "@/lib/format";
import type {
  BuildSelection,
  CompatibilityReport,
  HardwareCatalog,
} from "@/types/techcare";

interface PcBuilderPanelProps {
  catalog: HardwareCatalog | null;
  onPrintQuote: (report: CompatibilityReport) => void;
}

export function PcBuilderPanel({ catalog, onPrintQuote }: PcBuilderPanelProps) {
  const defaultSelection: BuildSelection | null = useMemo(() => {
    if (!catalog) return null;
    const preset = catalog.presets[1] ?? catalog.presets[0];
    if (preset) return preset.selection;
    return {
      cpuId: catalog.cpus[0]?.id ?? "",
      mainboardId: catalog.mainboards[0]?.id ?? "",
      ramId: catalog.rams[0]?.id ?? "",
      gpuId: catalog.gpus[0]?.id ?? "",
      storageId: catalog.storages[0]?.id ?? "",
      psuId: catalog.psus[0]?.id ?? "",
      caseId: catalog.cases[0]?.id ?? "",
    };
  }, [catalog]);

  const [customSelection, setCustomSelection] = useState<BuildSelection | null>(
    null
  );
  const [activePresetId, setActivePresetId] = useState<string>(
    catalog?.presets[1]?.id ?? ""
  );
  const [serverReport, setServerReport] = useState<CompatibilityReport | null>(
    null
  );
  const [isChecking, setIsChecking] = useState<boolean>(false);

  const selection = customSelection ?? defaultSelection;

  const localReport = useMemo(() => {
    if (!catalog || !selection) return null;
    return evaluateBuildCompatibility(selection, catalog);
  }, [catalog, selection]);

  useEffect(() => {
    if (!selection) return;
    let cancelled = false;
    async function verifyWithApi() {
      setIsChecking(true);
      try {
        const res = await fetch(apiUrl("/api/compatibility"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(selection),
        });
        if (!res.ok) return;
        const data = (await res.json()) as CompatibilityReport;
        if (!cancelled) {
          setServerReport(data);
        }
      } catch {
        // Fallback to deterministic report using loaded DB catalog
      } finally {
        if (!cancelled) {
          setIsChecking(false);
        }
      }
    }
    verifyWithApi();
    return () => {
      cancelled = true;
    };
  }, [selection]);

  if (!catalog || !selection || !localReport) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
        Đang tải danh mục linh kiện từ cơ sở dữ liệu PostgreSQL...
      </div>
    );
  }

  const report = serverReport ?? localReport;

  function handleSelectChange(field: keyof BuildSelection, value: string) {
    if (!selection) return;
    setActivePresetId("");
    setCustomSelection({ ...selection, [field]: value });
  }

  function applyPreset(presetId: string) {
    if (!catalog) return;
    const preset = catalog.presets.find((item) => item.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setCustomSelection(preset.selection);
  }

  const powerBarColor =
    report.power.status === "insufficient"
      ? "bg-red-600"
      : report.power.status === "tight"
        ? "bg-amber-500"
        : "bg-emerald-600";

  const powerWidthPercent = Math.min(report.power.loadPercentage, 100);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Công cụ Kiểm tra Tương thích &amp; Báo giá Cấu hình PC
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Dữ liệu giá bán và tồn kho đồng bộ trực tiếp từ bảng linh kiện
              trong PostgreSQL; kiểm tra Socket, RAM, BIOS, công suất PSU và
              kích thước vỏ Case.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyPreset(catalog.presets[1]?.id ?? "")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại mặc định
            </button>
            <button
              type="button"
              onClick={() => onPrintQuote(report)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Printer className="h-3.5 w-3.5" />
              In bảng báo giá PDF
            </button>
          </div>
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Cấu hình mẫu chọn nhanh
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {catalog.presets.map((preset) => {
              const isActive = activePresetId === preset.id;
              const isErrorDemo = preset.category === "error-demo";
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`rounded-lg border p-3 text-left transition ${
                    isActive
                      ? isErrorDemo
                        ? "border-red-500 bg-red-50/70"
                        : "border-blue-600 bg-blue-50/70"
                      : "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div
                    className={`text-xs font-bold ${
                      isErrorDemo ? "text-red-700" : "text-slate-900"
                    }`}
                  >
                    {preset.name}
                  </div>
                  <p className="mt-1 text-[11.5px] leading-snug text-slate-600">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-800">
                <Cpu className="h-4 w-4 text-blue-700" />
                Danh mục linh kiện từ cơ sở dữ liệu
              </h3>
              <span className="text-xs text-slate-500">
                {isChecking ? "Đang đối chiếu API..." : "Đã đồng bộ PostgreSQL"}
              </span>
            </div>

            <div className="space-y-4">
              <ComponentSelect
                label="1. Bộ vi xử lý (CPU)"
                value={selection.cpuId}
                onChange={(val) => handleSelectChange("cpuId", val)}
                options={catalog.cpus.map((item) => ({
                  id: item.id,
                  label: `${item.name} — ${item.socket} | Kho: ${item.stockQty ?? 0} — ${formatVnd(item.price)}`,
                }))}
              />

              <ComponentSelect
                label="2. Bo mạch chủ (Mainboard)"
                value={selection.mainboardId}
                onChange={(val) => handleSelectChange("mainboardId", val)}
                options={catalog.mainboards.map((item) => ({
                  id: item.id,
                  label: `${item.name} — ${item.ramSlots} khe ${item.ramType} | Kho: ${item.stockQty ?? 0} — ${formatVnd(item.price)}`,
                }))}
              />

              <ComponentSelect
                label="3. Bộ nhớ trong (RAM)"
                value={selection.ramId}
                onChange={(val) => handleSelectChange("ramId", val)}
                options={catalog.rams.map((item) => ({
                  id: item.id,
                  label: `${item.name} — Kho: ${item.stockQty ?? 0} — ${formatVnd(item.price)}`,
                }))}
              />

              <ComponentSelect
                label="4. Card đồ họa (VGA)"
                value={selection.gpuId}
                onChange={(val) => handleSelectChange("gpuId", val)}
                options={catalog.gpus.map((item) => ({
                  id: item.id,
                  label:
                    item.tier === 0
                      ? item.name
                      : `${item.name} — TDP ${item.tdp}W | Kho: ${item.stockQty ?? 0} — ${formatVnd(item.price)}`,
                }))}
              />

              <ComponentSelect
                label="5. Ổ cứng lưu trữ (SSD)"
                value={selection.storageId}
                onChange={(val) => handleSelectChange("storageId", val)}
                options={catalog.storages.map((item) => ({
                  id: item.id,
                  label: `${item.name} — Kho: ${item.stockQty ?? 0} — ${formatVnd(item.price)}`,
                }))}
              />

              <ComponentSelect
                label="6. Bộ nguồn máy tính (PSU)"
                value={selection.psuId}
                onChange={(val) => handleSelectChange("psuId", val)}
                options={catalog.psus.map((item) => ({
                  id: item.id,
                  label: `${item.name} — Kho: ${item.stockQty ?? 0} — ${formatVnd(item.price)}`,
                }))}
              />

              <ComponentSelect
                label="7. Vỏ thùng máy (Case)"
                value={selection.caseId}
                onChange={(val) => handleSelectChange("caseId", val)}
                options={catalog.cases.map((item) => ({
                  id: item.id,
                  label: `${item.name} — Kho: ${item.stockQty ?? 0} — ${formatVnd(item.price)}`,
                }))}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-800">
                <Gauge className="h-4 w-4 text-blue-700" />
                Ước tính hiệu năng chơi game (1080p tham khảo)
              </h3>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                Số liệu tham khảo
              </span>
            </div>

            {report.fpsEstimates.length === 0 ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                Không thể ước tính FPS vì cấu hình hiện tại không có nhân đồ họa
                tích hợp và chưa lắp VGA rời.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Tựa game</th>
                      <th className="py-2 pr-3 font-semibold">Thiết lập</th>
                      <th className="py-2 pr-3 text-right font-semibold">
                        1% Low
                      </th>
                      <th className="py-2 text-right font-semibold">
                        Trung bình
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.fpsEstimates.map((fps) => (
                      <tr key={fps.game}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-slate-900">
                            {fps.game}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {fps.note}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-600">
                          {fps.resolution} / {fps.preset}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-slate-600">
                          ~{fps.minFps} FPS
                        </td>
                        <td className="py-2.5 text-right font-mono font-bold text-blue-700">
                          ~{fps.avgFps} FPS
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div
            className={`rounded-xl border p-4 shadow-xs ${
              report.errorCount > 0
                ? "border-red-200 bg-red-50"
                : report.warningCount > 0
                  ? "border-amber-200 bg-amber-50"
                  : "border-emerald-200 bg-emerald-50"
            }`}
          >
            <div className="flex items-start gap-3">
              {report.errorCount > 0 ? (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              ) : report.warningCount > 0 ? (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              )}
              <div>
                <h3
                  className={`text-sm font-bold ${
                    report.errorCount > 0
                      ? "text-red-800"
                      : report.warningCount > 0
                        ? "text-amber-800"
                        : "text-emerald-800"
                  }`}
                >
                  {report.errorCount > 0
                    ? `Phát hiện ${report.errorCount} lỗi không tương thích`
                    : report.warningCount > 0
                      ? `Tương thích cơ bản — có ${report.warningCount} cảnh báo kỹ thuật`
                      : "Cấu hình tương thích hoàn toàn"}
                </h3>
                <p className="mt-1 text-xs text-slate-700">
                  {report.errorCount > 0
                    ? "Cần điều chỉnh các linh kiện báo đỏ bên dưới trước khi tiến hành lắp ráp."
                    : report.warningCount > 0
                      ? "Hệ thống có thể lắp ráp nhưng kỹ thuật viên cần lưu ý các khuyến nghị về BIOS, tồn kho hoặc công suất nguồn."
                      : "Tất cả thông số Socket, RAM, kích thước Case và công suất nguồn đều đạt chuẩn kỹ thuật."}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-800">
                <Zap className="h-4 w-4 text-blue-700" />
                Phân tích công suất nguồn (PSU)
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  report.power.status === "insufficient"
                    ? "bg-red-100 text-red-700"
                    : report.power.status === "tight"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {report.power.status === "insufficient"
                  ? "Thiếu nguồn"
                  : report.power.status === "tight"
                    ? "Sát tải"
                    : "An toàn"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
              <div>
                <div className="text-[11px] text-slate-500">Tải ước tính</div>
                <div className="font-mono text-sm font-bold text-slate-900">
                  {report.power.estimatedPeakWatt}W
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Khuyến nghị</div>
                <div className="font-mono text-sm font-bold text-blue-700">
                  {report.power.recommendedPsuWatt}W
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Nguồn đã chọn</div>
                <div className="font-mono text-sm font-bold text-slate-900">
                  {report.power.selectedPsuWatt}W
                </div>
              </div>
            </div>

            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[11.5px] text-slate-600">
                <span>
                  CPU {report.power.cpuTdp}W + VGA {report.power.gpuTdp}W + Hệ
                  thống {report.power.systemOverhead}W
                </span>
                <span className="font-mono font-semibold">
                  {report.power.loadPercentage}% tải PSU
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full transition-all ${powerBarColor}`}
                  style={{ width: `${powerWidthPercent}%` }}
                />
              </div>
            </div>
          </div>

          {report.issues.length > 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
                Chi tiết cảnh báo &amp; khuyến nghị ({report.issues.length})
              </h3>
              <div className="space-y-3">
                {report.issues.map((issue) => (
                  <div
                    key={issue.code}
                    className={`rounded-lg border p-3 text-xs ${
                      issue.severity === "error"
                        ? "border-red-200 bg-red-50/60"
                        : issue.severity === "warning"
                          ? "border-amber-200 bg-amber-50/60"
                          : "border-blue-200 bg-blue-50/50"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {issue.severity === "error" ? (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      ) : issue.severity === "warning" ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      ) : (
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      )}
                      <div className="space-y-1">
                        <div className="font-bold text-slate-900">
                          {issue.title}
                        </div>
                        <p className="text-slate-700">{issue.detail}</p>
                        <p className="font-medium text-slate-900">
                          Hướng xử lý: {issue.recommendation}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
              Bảng báo giá chi tiết
            </h3>
            <div className="divide-y divide-slate-100 text-xs">
              {report.items.map((item) => (
                <div
                  key={item.category}
                  className="flex items-start justify-between gap-3 py-2"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {item.category}: {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.spec} | Tồn kho: {item.stockQty}
                    </div>
                  </div>
                  <div className="shrink-0 font-mono font-semibold text-slate-800">
                    {formatVnd(item.price)}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="text-sm font-bold text-slate-900">
                Tổng chi phí dự kiến
              </span>
              <span className="font-mono text-lg font-bold text-blue-700">
                {formatVnd(report.totalPrice)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ComponentSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { id: string; label: string }[];
}

function ComponentSelect({
  label,
  value,
  onChange,
  options,
}: ComponentSelectProps) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
      >
        {options.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
