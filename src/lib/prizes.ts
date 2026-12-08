export function prizeStatusMeta(status: string): {
  label: string;
  runnerLabel: string;
  badgeClass: string;
} {
  switch ((status || "").toLowerCase()) {
    case "bank_submitted":
      return {
        label: "Đã có STK · Chờ chi thưởng",
        runnerLabel: "Đã gửi STK · Chờ BTC chi thưởng",
        badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
      };
    case "paid":
      return {
        label: "Đã chi thưởng · Chờ VĐV xác nhận",
        runnerLabel: "BTC đã chi thưởng · Cần bạn xác nhận",
        badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
      };
    case "confirmed":
      return {
        label: "VĐV đã xác nhận nhận thưởng",
        runnerLabel: "Đã nhận đủ thưởng",
        badgeClass: "border-emerald-300 bg-emerald-100/80 text-emerald-900",
      };
    case "cancelled":
      return {
        label: "Đã hủy",
        runnerLabel: "Đã hủy",
        badgeClass: "border-slate-200 bg-slate-100 text-slate-600",
      };
    default:
      return {
        label: "Đã công bố · Chờ STK VĐV",
        runnerLabel: "Đã đạt giải · Cần nhập STK",
        badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
      };
  }
}

export function prizePaymentMethodLabel(method?: string | null): string {
  switch ((method || "").toLowerCase()) {
    case "cash":
      return "Tiền mặt trực tiếp";
    case "in_kind":
      return "Trao hiện vật";
    case "bank_transfer":
      return "Chuyển khoản ngân hàng";
    default:
      return "—";
  }
}

export function formatResultDuration(seconds?: number | null): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}
