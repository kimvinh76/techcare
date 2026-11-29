import type { WarrantyRecord, WarrantyStatus } from "@/types/techcare";

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateVi(isoOrDate: string): string {
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) {
    return isoOrDate;
  }
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateTimeVi(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function computeWarrantyStatus(record: WarrantyRecord): {
  status: WarrantyStatus;
  remainingDays: number;
} {
  const now = new Date();
  const expiry = new Date(`${record.expiryDate}T23:59:59`);
  const diffMs = expiry.getTime() - now.getTime();
  const remainingDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (remainingDays < 0) {
    return { status: "expired", remainingDays };
  }
  if (remainingDays <= 90) {
    return { status: "expiring_soon", remainingDays };
  }
  return { status: "active", remainingDays };
}
