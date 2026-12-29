/** Khớp BE TicketQr / check-in ResolveRegistration. */

/**
 * Chuẩn hóa qrPayload API (object hoặc string) → chuỗi JSON cho QRCode.
 * null khi server chưa cấp QR (VĐV chưa bấm «Tôi muốn check-in»): không tự dựng QR, vì QR thiếu chữ ký luôn bị từ chối.
 */
export function buildCheckInQrValue(reg: { qrPayload?: unknown }): string | null {
  return normalizeQrPayload(reg.qrPayload);
}

function normalizeQrPayload(raw: unknown): string | null {
  if (raw == null) return null;
  if (typeof raw === "string") {
    const t = raw.trim();
    if (!t || t === "[object Object]") return null;
    return t;
  }
  if (typeof raw === "object") {
    try {
      return JSON.stringify(raw);
    } catch {
      return null;
    }
  }
  return null;
}

/** Lấy bib từ chuỗi QR đã quét (hỗ trợ snake/camel). */
export function extractBibFromQrPayload(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  try {
    const o = JSON.parse(t) as Record<string, unknown>;
    const bib = o.bib ?? o.Bib ?? o.bibNumber;
    if (typeof bib === "string" && bib.trim()) return bib.trim();
    if (typeof bib === "number" && Number.isFinite(bib)) return String(bib);
  } catch {
    /* plain text bib */
    if (/^\d{1,8}$/.test(t)) return t;
  }
  return null;
}
