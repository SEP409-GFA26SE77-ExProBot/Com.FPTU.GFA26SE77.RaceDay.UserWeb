/**
 * Nhân sự — BE Event module.
 * Hồ sơ nhân sự thuộc Organizer (1 email = 1 nhân sự, vai trò cố định); mỗi giải chỉ phân công vị trí.
 */
import api from "@/config/axios";
import type {
  AssignEventStaffDto,
  AssignStaffStationDto,
  CreateOrganizerStaffDto,
  EventStaffMemberDto,
  EventStaffRole,
  OrganizerStaffAccountResultDto,
  OrganizerStaffDetailDto,
  OrganizerStaffDto,
  OrganizerStaffStatusFilter,
  RemoveOrganizerStaffResultDto,
  ResetStaffPasswordResultDto,
  StaffDistanceOption,
  StaffLookupResultDto,
  StaffRouteDto,
  StaffStationDto,
  UpdateOrganizerStaffDto,
} from "@/dto/event-staff.dto";
import {
  buildStaffMapDataForEvent,
  buildStaffStationsForEvent,
} from "@/lib/event-staff-stations";

const STAFF_API = "api/v1/event";
const ORG_STAFF_API = `${STAFF_API}/organizer/staff`;

/** Checkpoint và nhiệm vụ phù hợp với vai trò được chọn. */
export async function listStaffStations(
  eventId: string,
  role: EventStaffRole
): Promise<StaffStationDto[]> {
  return buildStaffStationsForEvent(eventId, role);
}

/** Stations + polyline lộ trình theo cự ly (một lần load course). */
export async function listStaffMapData(
  eventId: string,
  role: EventStaffRole
): Promise<{
  stations: StaffStationDto[];
  routes: StaffRouteDto[];
  distances: StaffDistanceOption[];
}> {
  return buildStaffMapDataForEvent(eventId, role);
}

// ----- Phân công theo giải -----

export async function listEventStaff(
  eventId: string,
  role?: EventStaffRole
): Promise<EventStaffMemberDto[]> {
  const q = role ? `?role=${encodeURIComponent(role)}` : "";
  return api.get(`${STAFF_API}/organizer/${eventId}/staff${q}`);
}

/** Phân công hồ sơ có sẵn vào giải (lỗi STAFF_SCHEDULE_CONFLICT khi trùng lịch). */
export async function assignEventStaff(
  eventId: string,
  body: AssignEventStaffDto
): Promise<EventStaffMemberDto> {
  return api.post(`${STAFF_API}/organizer/${eventId}/staff`, {
    organizerStaffId: body.organizerStaffId,
    distanceId: body.distanceId ?? null,
    stationId: body.stationId ?? null,
    stationLabel: body.stationLabel ?? null,
    stations: body.stations ?? [],
  });
}

export async function assignEventStaffStation(
  eventId: string,
  body: AssignStaffStationDto
): Promise<EventStaffMemberDto> {
  return api.post(
    `${STAFF_API}/organizer/${eventId}/staff/${body.memberId}/station`,
    {
      distanceId: body.distanceId ?? null,
      stationId: body.stationId,
      stationLabel: body.stationLabel ?? null,
      stations: body.stations ?? undefined,
    }
  );
}

/** Gỡ khỏi giải này; hồ sơ và tài khoản vẫn còn. */
export async function revokeEventStaff(
  eventId: string,
  memberId: string
): Promise<void> {
  return api.delete(`${STAFF_API}/organizer/${eventId}/staff/${memberId}`);
}

// ----- Nhân sự của Organizer -----

export async function listOrganizerStaff(params?: {
  role?: EventStaffRole | "";
  status?: OrganizerStaffStatusFilter;
  q?: string;
}): Promise<OrganizerStaffDto[]> {
  const query = new URLSearchParams();
  if (params?.role) query.set("role", params.role);
  if (params?.status) query.set("status", params.status);
  if (params?.q?.trim()) query.set("q", params.q.trim());
  const qs = query.toString();
  return api.get(`${ORG_STAFF_API}${qs ? `?${qs}` : ""}`);
}

export async function getOrganizerStaff(
  staffId: string
): Promise<OrganizerStaffDetailDto> {
  return api.get(`${ORG_STAFF_API}/${staffId}`);
}

/** Tìm theo email; có eventId thì BE tính thêm trùng lịch và đã có trong giải chưa. */
export async function lookupOrganizerStaff(
  email: string,
  eventId?: string
): Promise<StaffLookupResultDto> {
  const query = new URLSearchParams({ email: email.trim() });
  if (eventId) query.set("eventId", eventId);
  return api.get(`${ORG_STAFF_API}/lookup?${query.toString()}`);
}

/** Tạo mới (gửi tài khoản về email) hoặc dùng lại tài khoản đã được Organizer khác giải phóng. */
export async function createOrganizerStaff(
  body: CreateOrganizerStaffDto
): Promise<OrganizerStaffAccountResultDto> {
  return api.post(ORG_STAFF_API, {
    email: body.email.trim(),
    fullName: body.fullName.trim(),
    phone: body.phone?.trim() || null,
    role: body.role,
    password: body.password?.trim() || null,
  });
}

export async function updateOrganizerStaff(
  staffId: string,
  body: UpdateOrganizerStaffDto
): Promise<OrganizerStaffDto> {
  return api.post(`${ORG_STAFF_API}/${staffId}/update`, {
    fullName: body.fullName.trim(),
    phone: body.phone?.trim() || null,
    email: body.email?.trim() || null,
  });
}

/** Cấp tài khoản cho hồ sơ cũ chưa có tài khoản. */
export async function provisionOrganizerStaff(
  staffId: string,
  password?: string
): Promise<OrganizerStaffAccountResultDto> {
  return api.post(`${ORG_STAFF_API}/${staffId}/provision`, {
    password: password?.trim() || null,
  });
}

export async function resetOrganizerStaffPassword(
  staffId: string
): Promise<ResetStaffPasswordResultDto> {
  return api.post(`${ORG_STAFF_API}/${staffId}/reset-password`);
}

export async function setOrganizerStaffLock(
  staffId: string,
  locked: boolean
): Promise<void> {
  return api.post(`${ORG_STAFF_API}/${staffId}/lock`, { locked });
}

/** «Xoá khỏi Organizer»: khoá tài khoản, gỡ khỏi các giải chưa kết thúc, giải phóng email. */
export async function removeOrganizerStaff(
  staffId: string
): Promise<RemoveOrganizerStaffResultDto> {
  return api.delete(`${ORG_STAFF_API}/${staffId}`);
}

/** Khôi phục hồ sơ đã xoá (409 khi email đã thuộc Organizer khác). */
export async function restoreOrganizerStaff(
  staffId: string
): Promise<OrganizerStaffDto> {
  return api.post(`${ORG_STAFF_API}/${staffId}/restore`);
}
