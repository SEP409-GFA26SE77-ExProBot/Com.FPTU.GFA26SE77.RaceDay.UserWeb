/** Nhân sự theo event — race-staff / photographer */

export type EventStaffRole = "race-staff" | "photographer";

export type EventStaffStatus = "invited" | "active" | "revoked";

export type StaffMapPointType = "start" | "finish" | "cp";

/** Mỗi nhân sự tối đa 1 vị trí trong một giải, mọi vai trò (khớp BE MaxPhotographerStations). */
export const PHOTOGRAPHER_MAX_STATIONS = 1;

export interface StaffStationDto {
  id: string;
  label: string;
  /** check_in | kit | medical | checkpoint | photo_zone | aid | other */
  kind: string;
  /** map = checkpoint từ course; duty = nhiệm vụ không gắn map */
  source?: "map" | "duty";
  mapCheckpointId?: string | null;
  distanceId?: string | null;
  distanceName?: string | null;
  /** Loại checkpoint trên bản đồ. */
  mapType?: StaffMapPointType | null;
  lat?: number | null;
  lng?: number | null;
}

/** Polyline lộ trình theo cự ly — vẽ trên map phân bổ */
export interface StaffRouteDto {
  distanceId: string;
  distanceName: string;
  polyline: { lat: number; lng: number }[];
}

export interface StaffStationItemDto {
  stationId: string;
  stationLabel?: string | null;
}

export interface EventStaffMemberDto {
  id: string;
  eventId: string;
  role: EventStaffRole;
  fullName: string;
  email: string;
  phone?: string;
  status: EventStaffStatus;
  stationId?: string | null;
  stationLabel?: string | null;
  /** Tối đa 1 vị trí mỗi giải (mọi vai trò). */
  stations?: StaffStationItemDto[];
  createdAt: string;
  userId?: string | null;
  accountLocked?: boolean;
  username?: string | null;
  /** Hồ sơ nhân sự thuộc Organizer (trang /my-events/staff/[staffId]). */
  organizerStaffId?: string | null;
}

/** POST /organizer/{eventId}/staff — phân công hồ sơ có sẵn vào giải. */
export interface AssignEventStaffDto {
  organizerStaffId: string;
  stationId?: string | null;
  stationLabel?: string | null;
  stations?: StaffStationItemDto[];
}

export interface ResetStaffPasswordResultDto {
  username: string;
  password: string;
  passwordSentByEmail: boolean;
}

export interface AssignStaffStationDto {
  memberId: string;
  stationId: string | null;
  stationLabel?: string | null;
  stations?: StaffStationItemDto[];
}

// ---------------------------------------------------------------------------
// Nhân sự thuộc Organizer: 1 email = 1 nhân sự, vai trò cố định.
// ---------------------------------------------------------------------------

/** invited = chưa đăng nhập lần nào; removed = đã xoá khỏi Organizer. */
export type OrganizerStaffStatus = "invited" | "active" | "removed";

/** Bộ lọc danh sách: thêm "locked" (tài khoản đang khoá). */
export type OrganizerStaffStatusFilter = "" | OrganizerStaffStatus | "locked";

export interface OrganizerStaffEventRefDto {
  eventId: string;
  eventName: string;
  eventDate: string;
  endDate?: string | null;
}

export interface OrganizerStaffDto {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: EventStaffRole;
  status: OrganizerStaffStatus;
  userId?: string | null;
  hasAccount: boolean;
  username?: string | null;
  accountLocked: boolean;
  /** Email tạm (dữ liệu cũ / trùng khi chuyển đổi): cần sửa thành email thật. */
  emailNeedsFix: boolean;
  activatedAt?: string | null;
  removedAt?: string | null;
  createdAt: string;
  upcomingEventCount: number;
  nextEvent?: OrganizerStaffEventRefDto | null;
}

export interface OrganizerStaffAssignmentDto {
  memberId: string;
  eventId: string;
  eventName: string;
  eventStatus: string;
  eventDate: string;
  endDate?: string | null;
  status: EventStaffStatus;
  stationId?: string | null;
  stationLabel?: string | null;
  upcoming: boolean;
}

export interface OrganizerStaffDetailDto {
  staff: OrganizerStaffDto;
  upcoming: OrganizerStaffAssignmentDto[];
  past: OrganizerStaffAssignmentDto[];
}

export interface StaffScheduleConflictDto {
  eventId: string;
  eventName: string;
  eventDate: string;
  endDate?: string | null;
}

/**
 * found: hồ sơ của mình · removed: hồ sơ của mình đã xoá · released: Organizer khác đã xoá, thêm lại được
 * bằng tài khoản cũ · not_found: tạo mới · taken: đang là nhân sự của Organizer khác.
 */
export type StaffLookupStatus = "found" | "removed" | "released" | "not_found" | "taken";

export interface StaffLookupResultDto {
  status: StaffLookupStatus;
  staff?: OrganizerStaffDto | null;
  role?: EventStaffRole | null;
  alreadyInEvent: boolean;
  conflicts: StaffScheduleConflictDto[];
}

export interface CreateOrganizerStaffDto {
  email: string;
  fullName: string;
  phone?: string | null;
  role: EventStaffRole;
  password?: string | null;
}

export interface UpdateOrganizerStaffDto {
  fullName: string;
  phone?: string | null;
  /** Chỉ sửa được khi hồ sơ đang dùng email tạm. */
  email?: string | null;
}

export interface OrganizerStaffAccountResultDto {
  staff: OrganizerStaffDto;
  /** true = dùng lại tài khoản đã được Organizer khác giải phóng (không có mật khẩu mới). */
  reused: boolean;
  username?: string | null;
  password?: string | null;
  passwordSentByEmail: boolean;
}

export interface RemoveOrganizerStaffResultDto {
  revokedAssignments: number;
}

/** Nhân sự bị gỡ khỏi giải vì đổi ngày giải nháp làm trùng lịch (PUT /organizer/{id}/profile). */
export interface RemovedStaffDto {
  memberId: string;
  organizerStaffId: string;
  fullName: string;
  role: EventStaffRole;
  conflictEventId: string;
  conflictEventName: string;
  conflictEventDate: string;
  conflictEndDate?: string | null;
}

export function memberStationIds(m: EventStaffMemberDto): string[] {
  if (m.stations && m.stations.length > 0) {
    return m.stations.map((s) => s.stationId).filter(Boolean);
  }
  return m.stationId ? [m.stationId] : [];
}

/** Cảnh báo mềm khi điểm quá xa / lệch ca — không chặn lưu. */
export function softWarnFarStations(
  selectedIds: string[],
  catalog: StaffStationDto[]
): string | null {
  const selected = selectedIds
    .map((id) => catalog.find((s) => s.id === id))
    .filter((s): s is StaffStationDto => !!s && s.source === "map");
  if (selected.length < 2) return null;

  const distanceIds = new Set(
    selected.map((s) => s.distanceId).filter((d): d is string => !!d)
  );
  if (distanceIds.size > 1) {
    return "Các điểm thuộc nhiều cự ly — khó cover trong cùng một ca.";
  }

  const types = new Set(selected.map((s) => s.mapType).filter(Boolean));
  if (types.has("start") && types.has("finish")) {
    return "Start và Finish cùng lúc thường khó — cân nhắc Di động hoặc tách ca.";
  }

  return null;
}

export function toStationItems(
  ids: string[],
  catalog: StaffStationDto[]
): StaffStationItemDto[] {
  return ids
    .map((id) => {
      const s = catalog.find((x) => x.id === id);
      return {
        stationId: id,
        stationLabel: s?.label ?? id,
      };
    })
    .filter((x) => !!x.stationId);
}
