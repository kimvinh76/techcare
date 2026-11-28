"use client";

import { useState } from "react";
import { Package, PlusCircle, Save, ShieldPlus } from "lucide-react";
import { apiUrl } from "@/lib/api";
import { formatDateVi, formatVnd } from "@/lib/format";
import type {
  ComponentCategory,
  HardwareCatalog,
  WarrantyLookupResult,
} from "@/types/techcare";

interface InventoryAdminPanelProps {
  catalog: HardwareCatalog | null;
  warrantyRecords: WarrantyLookupResult[];
  onRefreshAll: () => Promise<void>;
}

const CATEGORY_LABELS: Record<ComponentCategory, string> = {
  cpu: "CPU",
  mainboard: "Mainboard",
  ram: "RAM",
  gpu: "VGA",
  storage: "SSD",
  psu: "Nguồn (PSU)",
  case: "Vỏ Case",
};

export function InventoryAdminPanel({
  catalog,
  warrantyRecords,
  onRefreshAll,
}: InventoryAdminPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [stockEdits, setStockEdits] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string>("");
  const [inventoryMessage, setInventoryMessage] = useState<string>("");

  // Warranty registration form
  const [serialNumber, setSerialNumber] = useState<string>("");
  const [productName, setProductName] = useState<string>("");
  const [category, setCategory] = useState<string>("Linh kiện PC");
  const [brand, setBrand] = useState<string>("MSI");
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [purchaseDate, setPurchaseDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [warrantyMonths, setWarrantyMonths] = useState<string>("36");
  const [warrantyMsg, setWarrantyMsg] = useState<string>("");
  const [warrantyErr, setWarrantyErr] = useState<string>("");
  const [isSavingWarranty, setIsSavingWarranty] = useState<boolean>(false);

  const records = catalog?.allRecords ?? [];
  const filteredComponents = records.filter(
    (item) => categoryFilter === "all" || item.category === categoryFilter
  );

  async function handleSaveComponent(id: string, defaultPrice: number, defaultStock: number) {
    setSavingId(id);
    setInventoryMessage("");
    try {
      const price = Number(priceEdits[id] ?? defaultPrice);
      const stockQty = Number(stockEdits[id] ?? defaultStock);
      const res = await fetch(apiUrl(`/api/components/${id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ price, stockQty }),
      });
      if (res.ok) {
        await onRefreshAll();
        setInventoryMessage("Đã cập nhật giá bán và tồn kho vào PostgreSQL.");
      }
    } finally {
      setSavingId("");
    }
  }

  async function handleRegisterWarranty(e: React.FormEvent) {
    e.preventDefault();
    setWarrantyErr("");
    setWarrantyMsg("");
    setIsSavingWarranty(true);
    try {
      const res = await fetch(apiUrl("/api/warranty"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serialNumber,
          productName,
          category,
          brand,
          customerName,
          customerPhone,
          purchaseDate,
          warrantyMonths: Number(warrantyMonths),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWarrantyErr(data.error ?? "Không thể kích hoạt bảo hành.");
        return;
      }
      await onRefreshAll();
      setWarrantyMsg(
        `Đã kích hoạt bảo hành thành công cho mã Serial ${data.record.serialNumber}.`
      );
      setSerialNumber("");
      setProductName("");
      setCustomerName("");
      setCustomerPhone("");
    } catch {
      setWarrantyErr("Lỗi kết nối khi lưu hồ sơ bảo hành.");
    } finally {
      setIsSavingWarranty(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Component Inventory Management */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Package className="h-4 w-4 text-blue-700" />
              Quản trị Kho linh kiện &amp; Bảng giá (PostgreSQL)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Điều chỉnh giá bán và số lượng tồn kho trực tiếp; thay đổi sẽ cập
              nhật ngay sang phân hệ Kiểm tra cấu hình &amp; Báo giá PC.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                categoryFilter === "all"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Tất cả ({records.length})
            </button>
            {(Object.keys(CATEGORY_LABELS) as ComponentCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                  categoryFilter === cat
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        {inventoryMessage ? (
          <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
            {inventoryMessage}
          </div>
        ) : null}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Danh mục</th>
                <th className="py-2 pr-3 font-semibold">Tên linh kiện</th>
                <th className="py-2 pr-3 font-semibold">Giá bán (VND)</th>
                <th className="py-2 pr-3 font-semibold">Tồn kho</th>
                <th className="py-2 text-right font-semibold">Lưu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredComponents.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="font-semibold text-slate-900">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Hãng: {item.brand} | BH: {item.warrantyMonths} tháng
                    </div>
                  </td>
                  <td className="py-2 pr-3">
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={priceEdits[item.id] ?? String(item.price)}
                      onChange={(e) =>
                        setPriceEdits((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className="w-32 rounded border border-slate-300 px-2 py-1 font-mono text-xs text-slate-900"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <input
                      type="number"
                      min={0}
                      value={stockEdits[item.id] ?? String(item.stockQty)}
                      onChange={(e) =>
                        setStockEdits((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      className="w-20 rounded border border-slate-300 px-2 py-1 font-mono text-xs text-slate-900"
                    />
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={() =>
                        handleSaveComponent(item.id, item.price, item.stockQty)
                      }
                      className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                    >
                      <Save className="h-3 w-3" />
                      {savingId === item.id ? "Đang lưu" : "Lưu"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Warranty Activation + Records List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-800">
            <ShieldPlus className="h-4 w-4 text-blue-700" />
            Kích hoạt Bảo hành Sản phẩm mới
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Ghi nhận mã Serial khi xuất bán hàng để tra cứu tự động tại quầy
            tiếp nhận bảo hành.
          </p>

          <form onSubmit={handleRegisterWarranty} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Mã Serial (S/N) *
                </label>
                <input
                  type="text"
                  required
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="TC-VGA-2026-9901"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Hãng sản xuất
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tên sản phẩm / Cấu hình *
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="ASUS Dual RTX 4060 8GB OC"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Khách hàng *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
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
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Danh mục
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Ngày mua *
                </label>
                <input
                  type="date"
                  required
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Số tháng BH
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={warrantyMonths}
                  onChange={(e) => setWarrantyMonths(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                />
              </div>
            </div>

            {warrantyErr ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                {warrantyErr}
              </div>
            ) : null}
            {warrantyMsg ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                {warrantyMsg}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={isSavingWarranty}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              {isSavingWarranty ? "Đang lưu..." : "Lưu & Kích hoạt bảo hành"}
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-800">
            Danh sách Serial đã kích hoạt ({warrantyRecords.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Serial</th>
                  <th className="py-2 pr-3 font-semibold">Sản phẩm</th>
                  <th className="py-2 pr-3 font-semibold">Khách hàng</th>
                  <th className="py-2 text-right font-semibold">Hết hạn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {warrantyRecords.map(({ record, status }) => (
                  <tr key={record.serialNumber}>
                    <td className="py-2 pr-3 font-mono font-semibold text-blue-700">
                      {record.serialNumber}
                    </td>
                    <td className="py-2 pr-3">
                      <div className="font-semibold text-slate-900">
                        {record.productName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Hóa đơn: {record.invoiceCode}
                      </div>
                    </td>
                    <td className="py-2 pr-3">
                      <div>{record.customerName}</div>
                      <div className="text-[11px] text-slate-500">
                        {record.customerPhone}
                      </div>
                    </td>
                    <td className="py-2 text-right">
                      <div className="font-mono">
                        {formatDateVi(record.expiryDate)}
                      </div>
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          status === "expired"
                            ? "bg-red-100 text-red-700"
                            : status === "expiring_soon"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {status === "expired"
                          ? "Hết hạn"
                          : status === "expiring_soon"
                            ? "Sắp hết hạn"
                            : "Còn hạn"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 text-[11px] text-slate-500">
            Tổng giá trị kho hiện tại:{" "}
            <strong className="font-mono text-slate-800">
              {formatVnd(
                records.reduce((sum, item) => sum + item.price * item.stockQty, 0)
              )}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}
