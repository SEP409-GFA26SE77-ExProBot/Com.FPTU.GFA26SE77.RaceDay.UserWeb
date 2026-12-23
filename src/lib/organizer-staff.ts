/** Nhãn và định dạng cho nhân sự thuộc Organizer (UserWeb). */
import type {
  EventStaffRole,
  EventStaffStatus,
  OrganizerStaffDto,
  RemovedStaffDto,
  StaffScheduleConflictDto,
} from "@/dto/event-staff.dto";

export const STAFF_ROLE_LABELS: Record<EventStaffRole, string> = {
  "race-staff": "Nhân viên giải",
  photographer: "Nhiếp ảnh gia",
};

export const STAFF_ROLE_OPTIONS: { id: EventStaffRole; label: string }[] = [
  { id: "race-staff", label: STAFF_ROLE_LABELS["race-staff"] },
  { id: "photographer", label: STAFF_ROLE_LABELS.photographer },
];

export function staffRoleLabel(role?: string | null): string {
  return role === "photographer" || role === "race-staff"
    ? STAFF_ROLE_LABELS[role]
    : role || "—";
}

/** Email nội bộ (@staff.raceday.local) không phải email thật của nhân sự. */
export function isInternalStaffEmail(email?: string | null): boolean {
  return !!email && email.trim().toLowerCase().endsWith("@staff.raceday.local");
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "2027-10-14" → "14/10/2027" (ngày thuần, không đổi múi giờ). */
export function staffDateLabel(value?: string | null): string {
  if (!value) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/** Khoảng ngày giải: "14/10/2027" hoặc "14/10/2027 – 17/10/2027". */
export function staffDateRange(start: string, end?: string | null): string {
  const a = staffDateLabel(start);
  if (!end || end.slice(0, 10) === start.slice(0, 10)) return a;
  return `${a} – ${staffDateLabel(end)}`;
}

export function scheduleConflictText(conflict: StaffScheduleConflictDto): string {
  return `Nhân sự đã được phân công giải ${conflict.eventName} (${staffDateRange(
    conflict.eventDate,
    conflict.endDate
  )}), trùng ngày với giải này.`;
}

/**
 * Thông báo sau khi đổi ngày giải nháp: «Đã gỡ khỏi giải này do trùng lịch: A, B (đã phân công giải X, 14/10/2027).»
 */
export function removedStaffNotice(list: RemovedStaffDto[]): string {
  const groups = new Map<string, { event: string; names: string[] }>();
  for (const r of list) {
    const group = groups.get(r.conflictEventId) ?? {
      event: `${r.conflictEventName}, ${staffDateRange(r.conflictEventDate, r.conflictEndDate)}`,
      names: [],
    };
    group.names.push(r.fullName);
    groups.set(r.conflictEventId, group);
  }
  const parts = [...groups.values()].map(
    (g) => `${g.names.join(", ")} (đã phân công giải ${g.event})`
  );
  return `Đã gỡ khỏi giải này do trùng lịch: ${parts.join("; ")}.`;
}

export type StaffAccountState = "removed" | "no-account" | "locked" | "invited" | "active";

/** Trạng thái hiển thị của hồ sơ (ưu tiên: đã xoá → chưa có tài khoản → đã khoá → chưa đăng nhập → hoạt động). */
export function staffAccountState(s: OrganizerStaffDto): StaffAccountState {
  if (s.status === "removed") return "removed";
  if (!s.hasAccount) return "no-account";
  if (s.accountLocked) return "locked";
  if (s.status === "invited") return "invited";
  return "active";
}

export const STAFF_ACCOUNT_STATE_META: Record<
  StaffAccountState,
  { label: string; className: string }
> = {
  removed: { label: "Đã xoá", className: "border-zinc-300 bg-zinc-100 text-zinc-700" },
  "no-account": { label: "Chưa có tài khoản", className: "border-amber-300 bg-amber-50 text-amber-800" },
  locked: { label: "Đã khoá", className: "border-red-300 bg-red-50 text-red-700" },
  invited: { label: "Chưa đăng nhập", className: "border-sky-300 bg-sky-50 text-sky-800" },
  active: { label: "Đang hoạt động", className: "border-emerald-500/30 bg-emerald-500/15 text-emerald-800" },
};

export const ASSIGNMENT_STATUS_META: Record<
  EventStaffStatus,
  { label: string; className: string }
> = {
  invited: { label: "Chưa đăng nhập", className: "border-sky-300 bg-sky-50 text-sky-800" },
  active: { label: "Đang phân công", className: "border-emerald-500/30 bg-emerald-500/15 text-emerald-800" },
  revoked: { label: "Đã gỡ", className: "border-zinc-300 bg-zinc-100 text-zinc-700" },
};

/** Vị trí hiển thị: nhãn, mã, hoặc «Chưa phân vị trí». */
export function staffStationText(label?: string | null, id?: string | null): string {
  return label?.trim() || id?.trim() || "Chưa phân vị trí";
}

export function organizerStaffHref(staffId: string): string {
  return `/my-events/staff/${staffId}`;
}

export function eventStaffHref(eventId: string): string {
  return `/organizer/events/${eventId}/staff`;
}

/** Cự ly còn thiếu nhân sự trước khi gửi duyệt (khớp BE StaffCoverage). */
export interface StaffCoverageGap {
  distanceId: string;
  distanceName: string;
  missingRaceStaff: boolean;
  missingPhotographer: boolean;
}

/**
 * Mỗi cự ly cần ít nhất 1 Race staff và 1 Photographer được gán vào cự ly đó.
 * `distanceOf` trả cự ly của một phân công (BE `distanceId`, phân công cũ suy từ checkpoint).
 */
export function staffCoverageGaps<M extends { role: EventStaffRole; status: EventStaffStatus }>(
  distances: { id: string; name: string }[],
  members: M[],
  distanceOf: (m: M) => string | null
): StaffCoverageGap[] {
  const open = members.filter((m) => m.status !== "revoked");
  const gaps: StaffCoverageGap[] = [];
  for (const d of distances) {
    const here = open.filter((m) => distanceOf(m) === d.id);
    const missingRaceStaff = !here.some((m) => m.role === "race-staff");
    const missingPhotographer = !here.some((m) => m.role === "photographer");
    if (missingRaceStaff || missingPhotographer) {
      gaps.push({ distanceId: d.id, distanceName: d.name, missingRaceStaff, missingPhotographer });
    }
  }
  return gaps;
}

/** "21K: thiếu Photographer" */
export function staffCoverageGapText(gap: StaffCoverageGap): string {
  const parts = [
    gap.missingRaceStaff ? "Race staff" : null,
    gap.missingPhotographer ? "Photographer" : null,
  ].filter(Boolean);
  return `${gap.distanceName}: thiếu ${parts.join(" và ")}`;
}
