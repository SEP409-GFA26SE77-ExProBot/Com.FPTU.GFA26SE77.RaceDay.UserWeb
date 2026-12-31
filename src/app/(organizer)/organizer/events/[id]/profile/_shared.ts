export function statusKey(status: string) {
  return (status || "").toLowerCase().replace(/_/g, "-");
}

export function canEditProfile(status: string) {
  const k = statusKey(status);
  return k === "draft" || k === "rejected";
}

export function canSubmitForApproval(status: string) {
  const k = statusKey(status);
  return k === "draft" || k === "rejected";
}

export function canOpenRegistration(status: string) {
  const k = statusKey(status);
  return k === "approved" || k === "closed";
}

/** ISO UTC → "YYYY-MM-DD" theo ngày lịch Việt Nam (UTC+7), khớp BE TicketPricingValidator. */
export function utcToVnDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Ngày "YYYY-MM-DD" (giờ Việt Nam) → ISO UTC. Mở ĐK = 00:00:00 đầu ngày.
 */
export function vnDateInputToUtcIso(
  ymd: string,
  edge: "startOfDay" | "endOfDay"
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd.trim())) return null;
  const time = edge === "startOfDay" ? "00:00:00" : "23:59:59";
  const d = new Date(`${ymd.trim()}T${time}+07:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

/** ISO UTC → value for datetime-local (local timezone) */
export function utcToLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** datetime-local → ISO UTC */
export function localInputToUtcIso(local: string): string | null {
  if (!local.trim()) return null;
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

/** TimeOnly "HH:mm:ss" or "HH:mm" → "HH:mm" for input */
export function timeOnlyToInput(t: string | null | undefined): string {
  if (!t) return "";
  return t.slice(0, 5);
}

export function inputToTimeOnly(t: string): string | null {
  if (!t.trim()) return null;
  return t.length === 5 ? `${t}:00` : t;
}

export {
  PROFILE_DOC_TYPES,
  LEGACY_OPTIONAL_DOC_KEYS,
  LEGACY_OPTIONAL_DOC_META,
  isPlanRelatedDocument,
} from "@/lib/event-profile-docs";

/**
 * Hạn đăng ký mặc định, khớp BE RaceEvent.ResolveRegistrationClosesAtUtc:
 * 23:59:59 giờ Việt Nam ngày trước ngày chạy, không muộn hơn hạn gói.
 */
export function defaultRegistrationClosesAt(
  raceDate: string,
  packageExpiresAtUtc?: string | null
): Date | null {
  const raceDay = new Date(`${raceDate.slice(0, 10)}T00:00:00+07:00`);
  if (Number.isNaN(raceDay.getTime())) return null;
  const closes = new Date(raceDay.getTime() - 1000);
  const expires = packageExpiresAtUtc ? new Date(packageExpiresAtUtc) : null;
  return expires && expires < closes ? expires : closes;
}
