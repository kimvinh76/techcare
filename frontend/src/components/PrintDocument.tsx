"use client";

import { formatDateTimeVi, formatVnd } from "@/lib/format";
import type { CompatibilityReport, HelpdeskTicket } from "@/types/techcare";

interface PrintDocumentProps {
  mode: "ticket" | "quote" | null;
  ticket: HelpdeskTicket | null;
  quote: CompatibilityReport | null;
}

const STATUS_LABELS: Record<HelpdeskTicket["status"], string> = {
  received: "Tiếp nhận",
  diagnosing: "Đang kiểm tra",
  waiting_parts: "Chờ linh kiện",
  completed: "Hoàn tất",
};

const WARRANTY_LABELS: Record<HelpdeskTicket["warrantyStatus"], string> = {
  active: "Còn bảo hành",
  expiring_soon: "Sắp hết hạn bảo hành",
  expired: "Hết hạn bảo hành",
  unknown: "Chưa xác định / Ngoài hệ thống",
};

export function PrintDocument({ mode, ticket, quote }: PrintDocumentProps) {
  if (!mode) return null;

  if (mode === "ticket" && ticket) {
    return (
      <div className="print-only mx-auto max-w-[190mm] bg-white text-[12px] leading-relaxed text-slate-900">
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              TECHCARE SERVICE CENTER
            </h1>
            <p className="text-[11px] text-slate-600">
              Trung tâm Kỹ thuật Phần cứng &amp; Bảo hành PC — TP. Hồ Chí Minh
            </p>
            <p className="text-[11px] text-slate-600">
              Hotline kỹ thuật: 0867 579 310 | Email: support@techcare-portal.local
            </p>
          </div>
          <div className="text-right">
            <div className="text-base font-bold uppercase text-slate-900">
              Phiếu Biên Nhận Sửa Chữa
            </div>
            <div className="font-mono text-xs font-semibold text-blue-700">
              Mã phiếu: {ticket.ticketCode}
            </div>
            <div className="text-[11px] text-slate-600">
              Ngày tiếp nhận: {formatDateTimeVi(ticket.createdAt)}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 rounded border border-slate-300 p-3">
          <div>
            <h2 className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-700">
              Thông tin khách hàng
            </h2>
            <p>
              <strong>Họ tên:</strong> {ticket.customerName}
            </p>
            <p>
              <strong>Số điện thoại:</strong> {ticket.customerPhone}
            </p>
            <p>
              <strong>Kỹ thuật viên phụ trách:</strong> {ticket.technicianName}
            </p>
          </div>
          <div>
            <h2 className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-700">
              Thông tin thiết bị
            </h2>
            <p>
              <strong>Thiết bị / Linh kiện:</strong> {ticket.deviceModel}
            </p>
            <p>
              <strong>Số Serial (S/N):</strong>{" "}
              <span className="font-mono">{ticket.serialNumber}</span>
            </p>
            <p>
              <strong>Tình trạng bảo hành:</strong>{" "}
              {WARRANTY_LABELS[ticket.warrantyStatus]}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded border border-slate-300 p-3">
          <h2 className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-700">
            Mô tả sự cố &amp; Tình trạng tiếp nhận
          </h2>
          <p>
            <strong>Nhóm lỗi:</strong> {ticket.symptomLabel}
          </p>
          <p className="mt-1">
            <strong>Chi tiết khách hàng báo:</strong> {ticket.issueDescription}
          </p>
          <p className="mt-1">
            <strong>Phụ kiện đi kèm:</strong> {ticket.accessories}
          </p>
          <p className="mt-1">
            <strong>Trạng thái hiện tại:</strong> {STATUS_LABELS[ticket.status]}
          </p>
          <p className="mt-1">
            <strong>Chi phí dự kiến:</strong>{" "}
            {ticket.estimatedCost > 0
              ? formatVnd(ticket.estimatedCost)
              : "Miễn phí (Theo chế độ bảo hành)"}
          </p>
          {ticket.technicianNotes ? (
            <p className="mt-1">
              <strong>Ghi chú kỹ thuật:</strong> {ticket.technicianNotes}
            </p>
          ) : null}
        </div>

        <div className="mt-4">
          <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-700">
            Quy trình kiểm tra kỹ thuật chuẩn (Checklist SOP)
          </h2>
          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="w-10 border border-slate-300 px-2 py-1.5 text-center">
                  STT
                </th>
                <th className="border border-slate-300 px-2 py-1.5">
                  Hạng mục kiểm tra
                </th>
                <th className="w-24 border border-slate-300 px-2 py-1.5 text-center">
                  Kết quả
                </th>
              </tr>
            </thead>
            <tbody>
              {ticket.checklist.map((step, idx) => (
                <tr key={step.id}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    <div className="font-semibold">{step.title}</div>
                    <div className="text-slate-600">{step.detail}</div>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-medium">
                    {step.completed ? "Đã kiểm tra" : "Chờ xử lý"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 text-[10.5px] text-slate-600">
          <p>
            <strong>Lưu ý bảo hành:</strong> Quý khách vui lòng mang theo phiếu
            này khi đến nhận lại thiết bị. Trung tâm không chịu trách nhiệm về
            dữ liệu cá nhân lưu trong ổ cứng nếu khách hàng chưa yêu cầu sao lưu
            trước khi sửa chữa hoặc cài đặt lại hệ điều hành.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-8 text-center text-[11.5px]">
          <div>
            <p className="font-bold">Khách hàng bàn giao</p>
            <p className="text-[10.5px] text-slate-500">(Ký và ghi rõ họ tên)</p>
            <div className="mt-14 font-semibold">{ticket.customerName}</div>
          </div>
          <div>
            <p className="font-bold">Nhân viên kỹ thuật tiếp nhận</p>
            <p className="text-[10.5px] text-slate-500">(Ký và ghi rõ họ tên)</p>
            <div className="mt-14 font-semibold">{ticket.technicianName}</div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "quote" && quote) {
    return (
      <div className="print-only mx-auto max-w-[190mm] bg-white text-[12px] leading-relaxed text-slate-900">
        <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              TECHCARE PC BUILDER &amp; QUOTATION
            </h1>
            <p className="text-[11px] text-slate-600">
              Báo giá lắp ráp cấu hình PC &amp; Kiểm tra tương thích phần cứng
            </p>
          </div>
          <div className="text-right">
            <div className="text-base font-bold uppercase text-slate-900">
              Bảng Báo Giá Cấu Hình PC
            </div>
            <div className="text-[11px] text-slate-600">
              Ngày lập: {formatDateTimeVi(new Date().toISOString())}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <table className="w-full border-collapse border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="w-24 border border-slate-300 px-2 py-1.5">
                  Danh mục
                </th>
                <th className="border border-slate-300 px-2 py-1.5">
                  Tên linh kiện &amp; Thông số
                </th>
                <th className="w-20 border border-slate-300 px-2 py-1.5 text-center">
                  Bảo hành
                </th>
                <th className="w-28 border border-slate-300 px-2 py-1.5 text-right">
                  Đơn giá
                </th>
              </tr>
            </thead>
            <tbody>
              {quote.items.map((item) => (
                <tr key={item.category}>
                  <td className="border border-slate-300 px-2 py-1.5 font-semibold">
                    {item.category}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    <div className="font-semibold">{item.name}</div>
                    <div className="text-[10.5px] text-slate-600">
                      {item.spec}
                    </div>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {item.warrantyMonths > 0
                      ? `${item.warrantyMonths} tháng`
                      : "Theo CPU"}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-semibold">
                    {formatVnd(item.price)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50">
                <td
                  colSpan={3}
                  className="border border-slate-300 px-2 py-2 text-right font-bold uppercase"
                >
                  Tổng cộng dự kiến
                </td>
                <td className="border border-slate-300 px-2 py-2 text-right font-mono text-sm font-bold text-blue-700">
                  {formatVnd(quote.totalPrice)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 rounded border border-slate-300 p-3 text-[11px]">
          <div>
            <p>
              <strong>Kết quả kiểm tra tương thích:</strong>{" "}
              {quote.valid
                ? "Đạt chuẩn tương thích phần cứng"
                : `Phát hiện ${quote.errorCount} lỗi cần điều chỉnh`}
            </p>
            <p className="mt-1">
              <strong>Cảnh báo kỹ thuật:</strong> {quote.warningCount} mục
            </p>
          </div>
          <div>
            <p>
              <strong>Công suất tải tối đa ước tính:</strong>{" "}
              {quote.power.estimatedPeakWatt}W
            </p>
            <p className="mt-1">
              <strong>Nguồn đang chọn / Khuyến nghị:</strong>{" "}
              {quote.power.selectedPsuWatt}W / {quote.power.recommendedPsuWatt}W
            </p>
          </div>
        </div>

        {quote.issues.length > 0 ? (
          <div className="mt-4 rounded border border-slate-300 p-3 text-[11px]">
            <h2 className="mb-1.5 font-bold uppercase text-slate-700">
              Ghi chú kiểm tra kỹ thuật
            </h2>
            <ul className="list-disc space-y-1 pl-4">
              {quote.issues.map((issue) => (
                <li key={issue.code}>
                  <strong>{issue.title}:</strong> {issue.recommendation}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-6 text-[10.5px] text-slate-600">
          Báo giá bao gồm công lắp ráp, đi dây gọn gàng, cập nhật BIOS, cài đặt
          Windows dùng thử và stress test ổn định trước khi bàn giao.
        </div>
      </div>
    );
  }

  return null;
}
